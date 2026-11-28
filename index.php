<?php
    $wachenname = htmlspecialchars($_GET['wachenname'] ?? ''); // escapen gegen eingeschleustes HTML/JS aus der URL
?>
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Alarm Monitor Horoskop</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" />
    <link rel="stylesheet" href="index.css">
</head>
<body>
    <h1>Willkommen auf der Rettungswache <?php echo $wachenname ?></h1>
    <div class="container-fluid">
        <div class="row align-items-start">
            <div class="col-12 col-md-12">
                <div id="horoskop">
                    <div id="horoskop-content"></div>
                </div>
            </div>
            <div class="col-12 col-md-10">
                <div class="card mt-4">
                    <div class="card-body">
                        <h5 class="card-title">Aktuelle Straßensperrungen</h5>
                        <div class="row">
                            <div class="col-12 col-md-8">
                                <div id="closures-map"></div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div id="autobahn-closures"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-12 col-md-2 d-flex flex-column align-items-center">
                <div id="feedback" class="mt-4 text-center">
                    <div class="fw-semibold mb-2">Feedback per QR-Code</div>
                    <img id="feedback-qr" alt="Feedback QR-Code" width="200" height="200" />
                </div>
            </div>
        </div>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="index.js"></script>
    <script src="js/snowflakes.js"></script>
    <script src="js/fireworks.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/@popperjs/core@2.11.8/dist/umd/popper.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.min.js"></script>
</body>
</html>
