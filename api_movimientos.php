<?php
session_start();
require 'db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'No autorizado']);
    exit;
}

$action = $_GET['action'] ?? '';

if ($action == 'list') {
    $stmt = $pdo->query("
        SELECT m.*, p.nombre as producto, u.email 
        FROM movimientos m 
        JOIN productos p ON m.producto_id = p.id 
        JOIN usuarios u ON m.usuario_id = u.id 
        ORDER BY m.fecha DESC LIMIT 20
    ");
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
    exit;
}

if ($action == 'create' && $_SERVER['REQUEST_METHOD'] == 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $usuario_id = $_SESSION['user_id'];
    $tipo = $data['tipo'];
    $distribuidor = $data['distribuidor'] ?? 'Ninguno';

    // Recibimos un array de productos desde el Frontend
    $items = $data['items']; 

    try {
        $pdo->beginTransaction();

        foreach ($items as $item) {
            $producto_id = $item['id'];
            $cantidad = $item['cantidad'];

            // 1. Insertar movimiento
            $stmt = $pdo->prepare("INSERT INTO movimientos (producto_id, tipo, cantidad, usuario_id, distribuidor) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$producto_id, $tipo, $cantidad, $usuario_id, $distribuidor]);

            // 2. Actualizar stock
            if ($tipo == 'entrada') {
                $update = $pdo->prepare("UPDATE productos SET stock = stock + ? WHERE id = ?");
            } else {
                $update = $pdo->prepare("UPDATE productos SET stock = stock - ? WHERE id = ?");
            }
            $update->execute([$cantidad, $producto_id]);
        }

        $pdo->commit();
        echo json_encode(['status' => 'success']);
    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}
?>