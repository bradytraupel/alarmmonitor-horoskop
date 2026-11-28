<?php
// Proxy für die TomTom Traffic Incidents API, damit der API-Key nicht im Browser landet.
header('Content-Type: application/json; charset=utf-8');

$config = require __DIR__ . '/config.php';

// Antwort 5 Minuten zwischenspeichern, damit mehrere Monitore das TomTom-Kontingent nicht aufbrauchen.
// Gebiet im Dateinamen, damit eine geänderte bbox nicht den alten Cache liefert.
$cacheFile = sys_get_temp_dir() . '/tomtom-closures-' . md5($config['tomtom_bbox']) . '.json';
if (is_file($cacheFile) && time() - filemtime($cacheFile) < 300) {
    readfile($cacheFile);
    exit;
}

$query = http_build_query([
    'key' => $config['tomtom_api_key'],
    'bbox' => $config['tomtom_bbox'],
    'fields' => '{incidents{geometry{type,coordinates},properties{iconCategory,events{description},from,to,roadNumbers,startTime,endTime}}}',
    'language' => 'de-DE',
    'categoryFilter' => 8, // 8 = Straße gesperrt
    'timeValidityFilter' => 'present',
]);

$response = @file_get_contents('https://api.tomtom.com/traffic/services/5/incidentDetails?' . $query);
$data = $response === false ? null : json_decode($response, true);
if (!is_array($data)) {
    http_response_code(502);
    echo json_encode(['error' => 'TomTom API nicht erreichbar']);
    exit;
}

// Ort zu jeder Sperrung nachschlagen. Orte ändern sich nicht, daher dauerhaft pro Koordinate merken:
// so wird jede Sperrung nur beim ersten Auftauchen nachgeschlagen.
$orteFile = sys_get_temp_dir() . '/tomtom-orte.json';
$orte = is_file($orteFile) ? (json_decode(file_get_contents($orteFile), true) ?: []) : [];
$neueOrte = false;

foreach ($data['incidents'] ?? [] as $n => $incident) {
    $coords = $incident['geometry']['coordinates'] ?? null;
    // LineString: [[lon, lat], ...], Point: [lon, lat] -> ersten Punkt nehmen
    $punkt = is_array($coords[0] ?? null) ? $coords[0] : $coords;
    if (!is_array($punkt) || count($punkt) < 2) {
        continue;
    }
    $key = round($punkt[1], 4) . ',' . round($punkt[0], 4);
    if (!isset($orte[$key])) {
        $geo = @file_get_contents('https://api.tomtom.com/search/2/reverseGeocode/' . $key . '.json?'
            . http_build_query(['key' => $config['tomtom_api_key'], 'language' => 'de-DE']));
        $adresse = $geo === false ? null : (json_decode($geo, true)['addresses'][0]['address'] ?? null);
        if (empty($adresse['municipality'])) {
            continue; // Fehler nicht merken, beim nächsten Abruf erneut versuchen
        }
        $ort = $adresse['municipality'];
        $teil = $adresse['municipalitySubdivision'] ?? '';
        // "Mainz-Altstadt", aber "Gustavsburg" statt "Ginsheim-Gustavsburg-Gustavsburg"
        $orte[$key] = !$teil ? $ort : (str_contains($ort, $teil) ? $teil : "$ort-$teil");
        $neueOrte = true;
    }
    $data['incidents'][$n]['properties']['ort'] = $orte[$key];
}
$data['bbox'] = $config['tomtom_bbox']; // damit die Karte auf das Gebiet zoomt

if ($neueOrte) {
    // shortcut: Datei wächst mit jeder neuen Sperrungs-Koordinate (ein paar Bytes je Eintrag); bei Bedarf einfach löschen
    file_put_contents($orteFile, json_encode($orte, JSON_UNESCAPED_UNICODE), LOCK_EX);
}

$response = json_encode($data, JSON_UNESCAPED_UNICODE);
// Erst in temporäre Datei, dann umbenennen: so liest kein paralleler Aufruf eine halb geschriebene Datei
$tmp = $cacheFile . '.' . getmypid();
if (file_put_contents($tmp, $response) !== false) {
    rename($tmp, $cacheFile);
}
echo $response;
