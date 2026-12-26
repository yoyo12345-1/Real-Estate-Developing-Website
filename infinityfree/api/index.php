<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function respond(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $message, int $status = 400): never {
    respond(['error' => $message], $status);
}

function getDb(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    try {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        return $pdo;
    } catch (Throwable $e) {
        error_log('Database connection failed: ' . $e->getMessage());
        fail('Unable to connect to the database. Please check api/config.php.', 500);
    }
}

function jsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function isoDate(?string $ts): string {
    if (!$ts) return gmdate('Y-m-d\TH:i:s.000\Z');
    $time = strtotime($ts . ' UTC');
    return gmdate('Y-m-d\TH:i:s.000\Z', $time !== false ? $time : time());
}

function parseId($raw): ?int {
    if (is_int($raw) && $raw > 0) return $raw;
    if (is_string($raw) && ctype_digit($raw)) {
        $n = (int)$raw;
        return $n > 0 ? $n : null;
    }
    return null;
}

function slugify(string $input): string {
    $slug = strtolower($input);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';
    $slug = trim($slug, '-');
    return substr($slug, 0, 90);
}

function isSafeImageUrl(string $url): bool {
    $trimmed = trim($url);
    if ($trimmed === '') return false;
    if (str_starts_with($trimmed, '/')) {
        return !str_starts_with($trimmed, '//');
    }
    $parts = parse_url($trimmed);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return false;
    $scheme = strtolower($parts['scheme']);
    return $scheme === 'https' || $scheme === 'http';
}

function base64UrlDecode(string $data): string {
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function getBearerToken(): ?string {
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if (!$header && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $header = $v;
                break;
            }
        }
    }
    if (!str_starts_with($header, 'Bearer ')) return null;
    $token = trim(substr($header, 7));
    return $token !== '' ? $token : null;
}

function fetchFirebaseCerts(bool $forceRefresh = false): array {
    $cacheDir = __DIR__ . '/.cache';
    $cacheFile = $cacheDir . '/firebase_certs.json';
    if (!$forceRefresh && is_file($cacheFile) && (time() - filemtime($cacheFile)) < 3600) {
        $cached = json_decode((string)file_get_contents($cacheFile), true);
        if (is_array($cached) && count($cached) > 0) {
            return $cached;
        }
    }

    $url = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
    $body = false;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 6,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $resp = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($resp !== false && $code === 200) {
            $body = $resp;
        }
    }

    if ($body === false && ini_get('allow_url_fopen')) {
        $ctx = stream_context_create(['http' => ['timeout' => 6]]);
        $body = @file_get_contents($url, false, $ctx);
    }

    if ($body === false) {
        throw new RuntimeException('Unable to fetch Firebase public keys from Google.');
    }

    $certs = json_decode($body, true);
    if (!is_array($certs) || count($certs) === 0) {
        throw new RuntimeException('Invalid Firebase certificate response.');
    }

    if (!is_dir($cacheDir)) {
        @mkdir($cacheDir, 0750, true);
    }
    @file_put_contents($cacheFile, $body);
    return $certs;
}

function verifyFirebaseToken(string $token): array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        throw new RuntimeException('Malformed token.');
    }
    [$headerB64, $payloadB64, $sigB64] = $parts;
    $header = json_decode(base64UrlDecode($headerB64), true);
    $payload = json_decode(base64UrlDecode($payloadB64), true);
    $signature = base64UrlDecode($sigB64);

    if (!is_array($header) || !is_array($payload) || $signature === '') {
        throw new RuntimeException('Invalid token encoding.');
    }
    if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
        throw new RuntimeException('Unsupported token algorithm.');
    }

    $kid = (string)$header['kid'];
    $certs = fetchFirebaseCerts(false);
    if (!isset($certs[$kid])) {
        $certs = fetchFirebaseCerts(true);
    }
    if (!isset($certs[$kid])) {
        throw new RuntimeException('Unknown token signing key.');
    }

    $pubKey = openssl_pkey_get_public($certs[$kid]);
    if ($pubKey === false) {
        throw new RuntimeException('Invalid signing certificate.');
    }

    $verified = openssl_verify($headerB64 . '.' . $payloadB64, $signature, $pubKey, OPENSSL_ALGO_SHA256);
    if ($verified !== 1) {
        throw new RuntimeException('Invalid token signature.');
    }

    $now = time();
    $projectId = FIREBASE_PROJECT_ID;
    $expectedIss = 'https://securetoken.google.com/' . $projectId;

    if (($payload['aud'] ?? '') !== $projectId) {
        throw new RuntimeException('Token audience mismatch.');
    }
    if (($payload['iss'] ?? '') !== $expectedIss) {
        throw new RuntimeException('Token issuer mismatch.');
    }
    if (empty($payload['sub']) || !is_string($payload['sub'])) {
        throw new RuntimeException('Missing token subject.');
    }
    if (!isset($payload['exp']) || (int)$payload['exp'] < $now - 30) {
        throw new RuntimeException('Token has expired.');
    }
    if (!isset($payload['iat']) || (int)$payload['iat'] > $now + 60) {
        throw new RuntimeException('Token issued in the future.');
    }

    return $payload;
}

function getOrCreateUser(PDO $pdo, array $claims): array {
    $uid = (string)$claims['sub'];
    $email = strtolower(trim((string)($claims['email'] ?? '')));
    $name = trim((string)($claims['name'] ?? ''));
    $picture = trim((string)($claims['picture'] ?? ''));
    $emailVerified = $claims['email_verified'] ?? null;

    $shouldBeAdmin = (
        $email !== '' &&
        $email === strtolower(trim(ADMIN_EMAIL)) &&
        $emailVerified !== false
    );

    $stmt = $pdo->prepare('SELECT * FROM users WHERE uid = ? LIMIT 1');
    $stmt->execute([$uid]);
    $existing = $stmt->fetch();

    if ($existing) {
        $nextRole = ($shouldBeAdmin && $existing['role'] !== 'admin') ? 'admin' : $existing['role'];
        $nextName = $existing['full_name'] !== '' ? $existing['full_name'] : $name;
        $nextAvatar = $existing['avatar_url'] !== '' ? $existing['avatar_url'] : $picture;
        if (
            $existing['email'] !== $email ||
            $existing['role'] !== $nextRole ||
            $existing['full_name'] !== $nextName ||
            $existing['avatar_url'] !== $nextAvatar
        ) {
            $upd = $pdo->prepare('UPDATE users SET email = ?, role = ?, full_name = ?, avatar_url = ? WHERE id = ?');
            $upd->execute([$email, $nextRole, $nextName, $nextAvatar, $existing['id']]);
            $stmt->execute([$uid]);
            $existing = $stmt->fetch();
        }
        return $existing;
    }

    $fallbackName = $name !== '' ? $name : (explode('@', $email)[0] ?: 'Member');
    $role = $shouldBeAdmin ? 'admin' : 'customer';
    $ins = $pdo->prepare(
        'INSERT INTO users (uid, email, full_name, phone, bio, avatar_url, role, is_active) VALUES (?, ?, ?, "", "", ?, ?, 1)'
    );
    $ins->execute([$uid, $email, $fallbackName, $picture, $role]);
    $stmt->execute([$uid]);
    return $stmt->fetch();
}

function optionalAuth(): ?array {
    $token = getBearerToken();
    if (!$token) return null;
    try {
        $claims = verifyFirebaseToken($token);
        return getOrCreateUser(getDb(), $claims);
    } catch (Throwable $e) {
        return null;
    }
}

function requireAuth(): array {
    $token = getBearerToken();
    if (!$token) {
        fail('Authentication required. Please sign in.', 401);
    }
    try {
        $claims = verifyFirebaseToken($token);
        $user = getOrCreateUser(getDb(), $claims);
    } catch (Throwable $e) {
        error_log('Auth verification failed: ' . $e->getMessage());
        fail('Your session expired or is invalid. Please sign in again.', 401);
    }
    if ((int)$user['is_active'] !== 1) {
        fail('This account has been deactivated. Contact an administrator.', 403);
    }
    return $user;
}

function requireAdmin(): array {
    $user = requireAuth();
    if ($user['role'] !== 'admin') {
        fail('Administrator access is required for this action.', 403);
    }
    return $user;
}

function serializeUser(array $row): array {
    return [
        'id' => (int)$row['id'],
        'uid' => $row['uid'],
        'email' => $row['email'],
        'fullName' => $row['full_name'],
        'phone' => $row['phone'],
        'bio' => $row['bio'],
        'avatarUrl' => $row['avatar_url'],
        'role' => $row['role'],
        'isActive' => (int)$row['is_active'] === 1,
        'createdAt' => isoDate($row['created_at'] ?? null),
    ];
}

function hydrateProperties(PDO $pdo, array $rows, ?int $currentUserId = null): array {
    if (count($rows) === 0) return [];
    $ids = array_map(fn($r) => (int)$r['id'], $rows);
    $placeholders = implode(',', array_fill(0, count($ids), '?'));

    $typesRows = $pdo->query('SELECT id, name, slug FROM property_types')->fetchAll();
    $typeMap = [];
    foreach ($typesRows as $t) {
        $typeMap[(int)$t['id']] = ['name' => $t['name'], 'slug' => $t['slug']];
    }

    $imgStmt = $pdo->prepare(
        "SELECT * FROM property_images WHERE property_id IN ($placeholders) ORDER BY is_primary DESC, sort_order ASC, id ASC"
    );
    $imgStmt->execute($ids);
    $imagesByProp = [];
    foreach ($imgStmt->fetchAll() as $img) {
        $pid = (int)$img['property_id'];
        $imagesByProp[$pid][] = [
            'id' => (int)$img['id'],
            'propertyId' => $pid,
            'imageUrl' => $img['image_url'],
            'caption' => $img['caption'],
            'isPrimary' => (int)$img['is_primary'] === 1,
            'sortOrder' => (int)$img['sort_order'],
        ];
    }

    $favSet = [];
    if ($currentUserId !== null) {
        $favStmt = $pdo->prepare(
            "SELECT property_id FROM favorites WHERE user_id = ? AND property_id IN ($placeholders)"
        );
        $favStmt->execute(array_merge([$currentUserId], $ids));
        foreach ($favStmt->fetchAll() as $f) {
            $favSet[(int)$f['property_id']] = true;
        }
    }

    $result = [];
    foreach ($rows as $row) {
        $id = (int)$row['id'];
        $imgs = $imagesByProp[$id] ?? [];
        $typeInfo = $typeMap[(int)$row['property_type_id']] ?? ['name' => 'Property', 'slug' => 'property'];
        $result[] = [
            'id' => $id,
            'title' => $row['title'],
            'slug' => $row['slug'],
            'description' => $row['description'],
            'price' => (float)$row['price'],
            'location' => $row['location'],
            'address' => $row['address'],
            'propertyTypeId' => (int)$row['property_type_id'],
            'propertyTypeName' => $typeInfo['name'],
            'propertyTypeSlug' => $typeInfo['slug'],
            'bedrooms' => (int)$row['bedrooms'],
            'bathrooms' => (int)$row['bathrooms'],
            'areaSqm' => (int)$row['area_sqm'],
            'status' => $row['status'],
            'isFeatured' => (int)$row['is_featured'] === 1,
            'yearBuilt' => $row['year_built'] !== null ? (int)$row['year_built'] : null,
            'parkingSpaces' => (int)$row['parking_spaces'],
            'primaryImage' => $imgs[0]['imageUrl'] ?? DEFAULT_HERO_IMAGE,
            'images' => $imgs,
            'isFavorited' => isset($favSet[$id]),
            'createdAt' => isoDate($row['created_at'] ?? null),
            'updatedAt' => isoDate($row['updated_at'] ?? null),
        ];
    }
    return $result;
}

function removeLocalUpload(string $url): void {
    if (!str_starts_with($url, '/uploads/')) return;
    $name = basename($url);
    if ($name === '' || $name === '.' || $name === '..') return;
    $dir = realpath(UPLOADS_DIR);
    if ($dir === false) return;
    $target = realpath($dir . DIRECTORY_SEPARATOR . $name);
    if ($target !== false && str_starts_with($target, $dir . DIRECTORY_SEPARATOR) && is_file($target)) {
        @unlink($target);
    }
}

function loadSettingsMap(PDO $pdo): array {
    $rows = $pdo->query('SELECT `key`, `value` FROM settings')->fetchAll();
    $map = [];
    foreach ($rows as $r) {
        $map[$r['key']] = $r['value'];
    }
    return $map;
}

function serializeSettingRow(array $r): array {
    return [
        'id' => (int)$r['id'],
        'key' => $r['key'],
        'value' => $r['value'],
        'groupName' => $r['group_name'],
        'label' => $r['label'],
        'updatedAt' => isoDate($r['updated_at'] ?? null),
    ];
}

// Route resolution
$method = $_SERVER['REQUEST_METHOD'];
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$route = preg_replace('#^/api#', '', $uriPath) ?? '';
$route = '/' . trim($route, '/');

// ============================================================
// PUBLIC ENDPOINTS
// ============================================================

if ($method === 'GET' && $route === '/health') {
    respond(['status' => 'ok']);
}

if ($method === 'GET' && $route === '/public/settings') {
    respond(['settings' => loadSettingsMap(getDb())]);
}

if ($method === 'GET' && $route === '/property-types') {
    $pdo = getDb();
    $rows = $pdo->query('
        SELECT t.id, t.name, t.slug, t.description, t.sort_order, COUNT(p.id) AS property_count
        FROM property_types t
        LEFT JOIN properties p ON p.property_type_id = t.id
        GROUP BY t.id
        ORDER BY t.sort_order ASC, t.name ASC
    ')->fetchAll();
    respond([
        'propertyTypes' => array_map(fn($t) => [
            'id' => (int)$t['id'],
            'name' => $t['name'],
            'slug' => $t['slug'],
            'description' => $t['description'],
            'sortOrder' => (int)$t['sort_order'],
            'propertyCount' => (int)$t['property_count'],
        ], $rows),
    ]);
}

if ($method === 'GET' && $route === '/public/home') {
    $pdo = getDb();
    $user = optionalAuth();
    $uid = $user ? (int)$user['id'] : null;

    $featuredRows = $pdo->query('SELECT * FROM properties WHERE is_featured = 1 ORDER BY created_at DESC LIMIT 6')->fetchAll();
    $latestRows = $pdo->query('SELECT * FROM properties ORDER BY created_at DESC LIMIT 6')->fetchAll();
    $typeRows = $pdo->query('
        SELECT t.id, t.name, t.slug, t.description, t.sort_order, COUNT(p.id) AS property_count
        FROM property_types t
        LEFT JOIN properties p ON p.property_type_id = t.id
        GROUP BY t.id
        ORDER BY t.sort_order ASC
    ')->fetchAll();
    $reviewRows = $pdo->query('SELECT * FROM reviews WHERE is_published = 1 ORDER BY created_at DESC LIMIT 6')->fetchAll();
    $locations = $pdo->query('SELECT DISTINCT location FROM properties ORDER BY location ASC')->fetchAll(PDO::FETCH_COLUMN);

    respond([
        'featured' => hydrateProperties($pdo, $featuredRows, $uid),
        'latest' => hydrateProperties($pdo, $latestRows, $uid),
        'propertyTypes' => array_map(fn($t) => [
            'id' => (int)$t['id'],
            'name' => $t['name'],
            'slug' => $t['slug'],
            'description' => $t['description'],
            'sortOrder' => (int)$t['sort_order'],
            'propertyCount' => (int)$t['property_count'],
        ], $typeRows),
        'reviews' => array_map(fn($r) => [
            'id' => (int)$r['id'],
            'propertyId' => $r['property_id'] !== null ? (int)$r['property_id'] : null,
            'authorName' => $r['author_name'],
            'authorRole' => $r['author_role'],
            'rating' => (int)$r['rating'],
            'comment' => $r['comment'],
            'isPublished' => (int)$r['is_published'] === 1,
            'isDemo' => (int)$r['is_demo'] === 1,
            'createdAt' => isoDate($r['created_at'] ?? null),
        ], $reviewRows),
        'locations' => $locations,
        'settings' => loadSettingsMap($pdo),
    ]);
}

if ($method === 'GET' && $route === '/properties') {
    $pdo = getDb();
    $user = optionalAuth();
    $uid = $user ? (int)$user['id'] : null;

    $q = trim((string)($_GET['q'] ?? ''));
    $location = trim((string)($_GET['location'] ?? ''));
    $typeParam = trim((string)($_GET['type'] ?? ''));
    $status = trim((string)($_GET['status'] ?? ''));
    $minPrice = isset($_GET['minPrice']) && is_numeric($_GET['minPrice']) ? (float)$_GET['minPrice'] : 0;
    $maxPrice = isset($_GET['maxPrice']) && is_numeric($_GET['maxPrice']) ? (float)$_GET['maxPrice'] : 0;
    $bedrooms = isset($_GET['bedrooms']) && is_numeric($_GET['bedrooms']) ? (int)$_GET['bedrooms'] : 0;
    $bathrooms = isset($_GET['bathrooms']) && is_numeric($_GET['bathrooms']) ? (int)$_GET['bathrooms'] : 0;
    $minArea = isset($_GET['minArea']) && is_numeric($_GET['minArea']) ? (int)$_GET['minArea'] : 0;
    $maxArea = isset($_GET['maxArea']) && is_numeric($_GET['maxArea']) ? (int)$_GET['maxArea'] : 0;
    $featured = ($_GET['featured'] ?? '') === 'true' || ($_GET['featured'] ?? '') === '1';
    $sort = (string)($_GET['sort'] ?? 'newest');
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(48, max(1, (int)($_GET['limit'] ?? 9)));
    $offset = ($page - 1) * $limit;

    $where = [];
    $params = [];

    if ($q !== '') {
        $pattern = '%' . $q . '%';
        $where[] = '(title LIKE ? OR description LIKE ? OR location LIKE ? OR address LIKE ?)';
        array_push($params, $pattern, $pattern, $pattern, $pattern);
    }
    if ($location !== '' && strtolower($location) !== 'all') {
        $where[] = 'location LIKE ?';
        $params[] = '%' . $location . '%';
    }
    if ($typeParam !== '' && strtolower($typeParam) !== 'all') {
        $tStmt = $pdo->prepare('SELECT id FROM property_types WHERE slug = ? OR id = ? LIMIT 1');
        $tStmt->execute([strtolower($typeParam), ctype_digit($typeParam) ? (int)$typeParam : -1]);
        $tid = $tStmt->fetchColumn();
        if ($tid === false) {
            respond(['properties' => [], 'total' => 0, 'page' => $page, 'limit' => $limit, 'totalPages' => 1, 'locations' => []]);
        }
        $where[] = 'property_type_id = ?';
        $params[] = (int)$tid;
    }
    if (in_array($status, ['For Sale', 'For Rent', 'Sold', 'Rented'], true)) {
        $where[] = 'status = ?';
        $params[] = $status;
    }
    if ($minPrice > 0) { $where[] = 'price >= ?'; $params[] = $minPrice; }
    if ($maxPrice > 0) { $where[] = 'price <= ?'; $params[] = $maxPrice; }
    if ($bedrooms > 0) { $where[] = 'bedrooms >= ?'; $params[] = $bedrooms; }
    if ($bathrooms > 0) { $where[] = 'bathrooms >= ?'; $params[] = $bathrooms; }
    if ($minArea > 0) { $where[] = 'area_sqm >= ?'; $params[] = $minArea; }
    if ($maxArea > 0) { $where[] = 'area_sqm <= ?'; $params[] = $maxArea; }
    if ($featured) { $where[] = 'is_featured = 1'; }

    $whereSql = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    $orderSql = match ($sort) {
        'price_asc' => 'price ASC, id DESC',
        'price_desc' => 'price DESC, id DESC',
        'area_desc' => 'area_sqm DESC, id DESC',
        'oldest' => 'created_at ASC, id ASC',
        default => 'created_at DESC, id DESC',
    };

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM properties $whereSql");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $listStmt = $pdo->prepare("SELECT * FROM properties $whereSql ORDER BY $orderSql LIMIT $limit OFFSET $offset");
    $listStmt->execute($params);
    $rows = $listStmt->fetchAll();

    $locations = $pdo->query('SELECT DISTINCT location FROM properties ORDER BY location ASC')->fetchAll(PDO::FETCH_COLUMN);

    respond([
        'properties' => hydrateProperties($pdo, $rows, $uid),
        'total' => $total,
        'page' => $page,
        'limit' => $limit,
        'totalPages' => max(1, (int)ceil($total / $limit)),
        'locations' => $locations,
    ]);
}

if ($method === 'GET' && preg_match('#^/properties/([^/]+)$#', $route, $m)) {
    $pdo = getDb();
    $user = optionalAuth();
    $uid = $user ? (int)$user['id'] : null;
    $ident = urldecode($m[1]);

    if (ctype_digit($ident)) {
        $stmt = $pdo->prepare('SELECT * FROM properties WHERE id = ? OR slug = ? LIMIT 1');
        $stmt->execute([(int)$ident, $ident]);
    } else {
        $stmt = $pdo->prepare('SELECT * FROM properties WHERE slug = ? LIMIT 1');
        $stmt->execute([$ident]);
    }
    $row = $stmt->fetch();
    if (!$row) fail('Property not found.', 404);

    $item = hydrateProperties($pdo, [$row], $uid)[0];

    $relStmt = $pdo->prepare('SELECT * FROM properties WHERE property_type_id = ? AND id != ? ORDER BY is_featured DESC, created_at DESC LIMIT 3');
    $relStmt->execute([(int)$row['property_type_id'], (int)$row['id']]);
    $related = hydrateProperties($pdo, $relStmt->fetchAll(), $uid);

    $revStmt = $pdo->prepare('SELECT * FROM reviews WHERE property_id = ? AND is_published = 1 ORDER BY created_at DESC');
    $revStmt->execute([(int)$row['id']]);
    $propReviews = array_map(fn($r) => [
        'id' => (int)$r['id'],
        'propertyId' => $r['property_id'] !== null ? (int)$r['property_id'] : null,
        'authorName' => $r['author_name'],
        'authorRole' => $r['author_role'],
        'rating' => (int)$r['rating'],
        'comment' => $r['comment'],
        'isPublished' => (int)$r['is_published'] === 1,
        'isDemo' => (int)$r['is_demo'] === 1,
        'createdAt' => isoDate($r['created_at'] ?? null),
    ], $revStmt->fetchAll());

    respond(['property' => $item, 'related' => $related, 'reviews' => $propReviews]);
}

if ($method === 'GET' && $route === '/faqs') {
    $rows = getDb()->query('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')->fetchAll();
    respond([
        'faqs' => array_map(fn($f) => [
            'id' => (int)$f['id'],
            'category' => $f['category'],
            'question' => $f['question'],
            'answer' => $f['answer'],
            'sortOrder' => (int)$f['sort_order'],
            'isPublished' => (int)$f['is_published'] === 1,
        ], $rows),
    ]);
}

if ($method === 'GET' && $route === '/reviews') {
    $rows = getDb()->query('SELECT * FROM reviews WHERE is_published = 1 ORDER BY created_at DESC')->fetchAll();
    respond([
        'reviews' => array_map(fn($r) => [
            'id' => (int)$r['id'],
            'propertyId' => $r['property_id'] !== null ? (int)$r['property_id'] : null,
            'authorName' => $r['author_name'],
            'authorRole' => $r['author_role'],
            'rating' => (int)$r['rating'],
            'comment' => $r['comment'],
            'isPublished' => (int)$r['is_published'] === 1,
            'isDemo' => (int)$r['is_demo'] === 1,
            'createdAt' => isoDate($r['created_at'] ?? null),
        ], $rows),
    ]);
}

if ($method === 'POST' && $route === '/inquiries') {
    $pdo = getDb();
    $user = optionalAuth();
    $body = jsonBody();

    $propertyId = parseId($body['propertyId'] ?? null);
    $fullName = trim((string)($body['fullName'] ?? ''));
    $email = trim((string)($body['email'] ?? ''));
    $phone = trim((string)($body['phone'] ?? ''));
    $message = trim((string)($body['message'] ?? ''));
    $preferredDate = trim((string)($body['preferredDate'] ?? ''));

    if (!$propertyId || strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($message) < 10) {
        fail('Please check the inquiry form fields.');
    }

    $pStmt = $pdo->prepare('SELECT id, title FROM properties WHERE id = ? LIMIT 1');
    $pStmt->execute([$propertyId]);
    $prop = $pStmt->fetch();
    if (!$prop) fail('Selected property could not be found.', 404);

    $ins = $pdo->prepare('
        INSERT INTO inquiries (property_id, user_id, full_name, email, phone, message, preferred_date, status, admin_notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, "New", "")
    ');
    $ins->execute([
        $propertyId,
        $user ? (int)$user['id'] : null,
        substr($fullName, 0, 120),
        substr($email, 0, 180),
        substr($phone, 0, 40),
        substr($message, 0, 2000),
        substr($preferredDate, 0, 40),
    ]);
    $id = (int)$pdo->lastInsertId();

    respond([
        'inquiry' => [
            'id' => $id,
            'propertyId' => $propertyId,
            'propertyTitle' => $prop['title'],
            'status' => 'New',
            'createdAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
        ],
        'message' => 'Inquiry submitted successfully. Our team will respond within one business day.',
    ], 201);
}

if ($method === 'POST' && $route === '/contact') {
    $pdo = getDb();
    $body = jsonBody();

    $fullName = trim((string)($body['fullName'] ?? ''));
    $email = trim((string)($body['email'] ?? ''));
    $phone = trim((string)($body['phone'] ?? ''));
    $subject = trim((string)($body['subject'] ?? ''));
    $message = trim((string)($body['message'] ?? ''));

    if (strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($subject) < 3 || strlen($message) < 10) {
        fail('Please check all required contact fields.');
    }

    $ins = $pdo->prepare('
        INSERT INTO contact_messages (full_name, email, phone, subject, message, status)
        VALUES (?, ?, ?, ?, ?, "Unread")
    ');
    $ins->execute([
        substr($fullName, 0, 120),
        substr($email, 0, 180),
        substr($phone, 0, 40),
        substr($subject, 0, 160),
        substr($message, 0, 3000),
    ]);

    respond([
        'id' => (int)$pdo->lastInsertId(),
        'message' => 'Thank you for reaching out. Your message has been received.',
    ], 201);
}

// ============================================================
// AUTHENTICATED CUSTOMER ROUTES
// ============================================================

if ($method === 'GET' && $route === '/me') {
    $user = requireAuth();
    $pdo = getDb();
    $uid = (int)$user['id'];

    $favStmt = $pdo->prepare('SELECT COUNT(*) FROM favorites WHERE user_id = ?');
    $favStmt->execute([$uid]);
    $inqStmt = $pdo->prepare('SELECT COUNT(*) FROM inquiries WHERE user_id = ?');
    $inqStmt->execute([$uid]);

    respond([
        'user' => serializeUser($user),
        'stats' => [
            'savedCount' => (int)$favStmt->fetchColumn(),
            'inquiriesCount' => (int)$inqStmt->fetchColumn(),
        ],
    ]);
}

if ($method === 'PUT' && $route === '/me') {
    $user = requireAuth();
    $body = jsonBody();
    $fullName = trim((string)($body['fullName'] ?? ''));
    $phone = trim((string)($body['phone'] ?? ''));
    $bio = trim((string)($body['bio'] ?? ''));

    if (strlen($fullName) < 2) fail('Full name is required.');

    $pdo = getDb();
    $upd = $pdo->prepare('UPDATE users SET full_name = ?, phone = ?, bio = ? WHERE id = ?');
    $upd->execute([substr($fullName, 0, 120), substr($phone, 0, 40), substr($bio, 0, 600), (int)$user['id']]);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([(int)$user['id']]);
    respond(['user' => serializeUser($stmt->fetch()), 'message' => 'Profile updated successfully.']);
}

if ($method === 'GET' && $route === '/me/favorites') {
    $user = requireAuth();
    $pdo = getDb();
    $stmt = $pdo->prepare('
        SELECT p.*
        FROM favorites f
        INNER JOIN properties p ON p.id = f.property_id
        WHERE f.user_id = ?
        ORDER BY f.created_at DESC
    ');
    $stmt->execute([(int)$user['id']]);
    respond(['properties' => hydrateProperties($pdo, $stmt->fetchAll(), (int)$user['id'])]);
}

if ($method === 'POST' && preg_match('#^/favorites/(\d+)$#', $route, $m)) {
    $user = requireAuth();
    $pdo = getDb();
    $propertyId = (int)$m[1];
    $chk = $pdo->prepare('SELECT id FROM properties WHERE id = ? LIMIT 1');
    $chk->execute([$propertyId]);
    if (!$chk->fetch()) fail('Property not found.', 404);
    $ins = $pdo->prepare('INSERT IGNORE INTO favorites (user_id, property_id) VALUES (?, ?)');
    $ins->execute([(int)$user['id'], $propertyId]);
    respond(['saved' => true, 'propertyId' => $propertyId]);
}

if ($method === 'DELETE' && preg_match('#^/favorites/(\d+)$#', $route, $m)) {
    $user = requireAuth();
    $pdo = getDb();
    $propertyId = (int)$m[1];
    $del = $pdo->prepare('DELETE FROM favorites WHERE user_id = ? AND property_id = ?');
    $del->execute([(int)$user['id'], $propertyId]);
    respond(['saved' => false, 'propertyId' => $propertyId]);
}

if ($method === 'GET' && $route === '/me/inquiries') {
    $user = requireAuth();
    $pdo = getDb();
    $stmt = $pdo->prepare('
        SELECT i.*, p.title AS property_title, p.slug AS property_slug, p.location AS property_location
        FROM inquiries i
        INNER JOIN properties p ON p.id = i.property_id
        WHERE i.user_id = ?
        ORDER BY i.created_at DESC
    ');
    $stmt->execute([(int)$user['id']]);
    respond([
        'inquiries' => array_map(fn($r) => [
            'id' => (int)$r['id'],
            'propertyId' => (int)$r['property_id'],
            'propertyTitle' => $r['property_title'],
            'propertySlug' => $r['property_slug'],
            'propertyLocation' => $r['property_location'],
            'userId' => $r['user_id'] !== null ? (int)$r['user_id'] : null,
            'fullName' => $r['full_name'],
            'email' => $r['email'],
            'phone' => $r['phone'],
            'message' => $r['message'],
            'preferredDate' => $r['preferred_date'],
            'status' => $r['status'],
            'adminNotes' => $r['admin_notes'],
            'createdAt' => isoDate($r['created_at'] ?? null),
        ], $stmt->fetchAll()),
    ]);
}

// ============================================================
// ADMIN ROUTES
// ============================================================

if ($method === 'GET' && $route === '/admin/overview') {
    requireAdmin();
    $pdo = getDb();

    $statusRows = $pdo->query('SELECT status, COUNT(*) AS total FROM properties GROUP BY status')->fetchAll();
    $typeRows = $pdo->query('
        SELECT t.name, COUNT(p.id) AS total
        FROM property_types t
        LEFT JOIN properties p ON p.property_type_id = t.id
        GROUP BY t.id
        ORDER BY t.sort_order ASC
    ')->fetchAll();
    $recentInq = $pdo->query('
        SELECT i.*, p.title AS property_title, p.slug AS property_slug, p.location AS property_location
        FROM inquiries i
        INNER JOIN properties p ON p.id = i.property_id
        ORDER BY i.created_at DESC
        LIMIT 6
    ')->fetchAll();
    $recentProps = $pdo->query('SELECT * FROM properties ORDER BY created_at DESC LIMIT 5')->fetchAll();

    respond([
        'overview' => [
            'totalProperties' => (int)$pdo->query('SELECT COUNT(*) FROM properties')->fetchColumn(),
            'activeProperties' => (int)$pdo->query("SELECT COUNT(*) FROM properties WHERE status IN ('For Sale', 'For Rent')")->fetchColumn(),
            'soldOrRentedProperties' => (int)$pdo->query("SELECT COUNT(*) FROM properties WHERE status IN ('Sold', 'Rented')")->fetchColumn(),
            'featuredProperties' => (int)$pdo->query('SELECT COUNT(*) FROM properties WHERE is_featured = 1')->fetchColumn(),
            'totalCustomers' => (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'customer'")->fetchColumn(),
            'totalInquiries' => (int)$pdo->query('SELECT COUNT(*) FROM inquiries')->fetchColumn(),
            'newInquiries' => (int)$pdo->query("SELECT COUNT(*) FROM inquiries WHERE status = 'New'")->fetchColumn(),
            'unreadMessages' => (int)$pdo->query("SELECT COUNT(*) FROM contact_messages WHERE status = 'Unread'")->fetchColumn(),
            'statusBreakdown' => array_map(fn($s) => ['status' => $s['status'], 'count' => (int)$s['total']], $statusRows),
            'typeBreakdown' => array_map(fn($t) => ['name' => $t['name'], 'count' => (int)$t['total']], $typeRows),
            'recentInquiries' => array_map(fn($r) => [
                'id' => (int)$r['id'],
                'propertyId' => (int)$r['property_id'],
                'propertyTitle' => $r['property_title'],
                'propertySlug' => $r['property_slug'],
                'propertyLocation' => $r['property_location'],
                'userId' => $r['user_id'] !== null ? (int)$r['user_id'] : null,
                'fullName' => $r['full_name'],
                'email' => $r['email'],
                'phone' => $r['phone'],
                'message' => $r['message'],
                'preferredDate' => $r['preferred_date'],
                'status' => $r['status'],
                'adminNotes' => $r['admin_notes'],
                'createdAt' => isoDate($r['created_at'] ?? null),
            ], $recentInq),
            'recentProperties' => hydrateProperties($pdo, $recentProps),
        ],
    ]);
}

// --- Admin Properties CRUD ---
if ($method === 'GET' && $route === '/admin/properties') {
    requireAdmin();
    $pdo = getDb();
    $rows = $pdo->query('SELECT * FROM properties ORDER BY created_at DESC')->fetchAll();
    respond(['properties' => hydrateProperties($pdo, $rows)]);
}

if ($method === 'POST' && $route === '/admin/properties') {
    $admin = requireAdmin();
    $pdo = getDb();
    $body = jsonBody();

    $title = trim((string)($body['title'] ?? ''));
    $description = trim((string)($body['description'] ?? ''));
    $price = isset($body['price']) && is_numeric($body['price']) ? (float)$body['price'] : 0;
    $location = trim((string)($body['location'] ?? ''));
    $address = trim((string)($body['address'] ?? ''));
    $typeId = parseId($body['propertyTypeId'] ?? null);
    $areaSqm = isset($body['areaSqm']) && is_numeric($body['areaSqm']) ? (int)$body['areaSqm'] : 0;
    $bedrooms = max(0, (int)($body['bedrooms'] ?? 0));
    $bathrooms = max(0, (int)($body['bathrooms'] ?? 0));
    $parking = max(0, (int)($body['parkingSpaces'] ?? 0));
    $status = in_array($body['status'] ?? '', ['For Sale', 'For Rent', 'Sold', 'Rented'], true) ? $body['status'] : 'For Sale';
    $isFeatured = !empty($body['isFeatured']) ? 1 : 0;
    $yearBuilt = isset($body['yearBuilt']) && is_numeric($body['yearBuilt']) ? (int)$body['yearBuilt'] : null;

    if (strlen($title) < 3 || strlen($description) < 20 || $price <= 0 || !$typeId || $areaSqm <= 0 || strlen($location) < 2 || strlen($address) < 4) {
        fail('Please fill all required property fields with valid values.');
    }

    $tChk = $pdo->prepare('SELECT id FROM property_types WHERE id = ? LIMIT 1');
    $tChk->execute([$typeId]);
    if (!$tChk->fetch()) fail('Selected property type does not exist.');

    $slug = (slugify($title) ?: 'property') . '-' . bin2hex(random_bytes(3));
    $ins = $pdo->prepare('
        INSERT INTO properties (title, slug, description, price, location, address, property_type_id, bedrooms, bathrooms, area_sqm, status, is_featured, year_built, parking_spaces, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');
    $ins->execute([
        substr($title, 0, 140), $slug, substr($description, 0, 5000), $price,
        substr($location, 0, 120), substr($address, 0, 220), $typeId,
        $bedrooms, $bathrooms, $areaSqm, $status, $isFeatured, $yearBuilt, $parking, (int)$admin['id'],
    ]);
    $newId = (int)$pdo->lastInsertId();

    $primaryUrl = trim((string)($body['primaryImageUrl'] ?? ''));
    if ($primaryUrl !== '' && isSafeImageUrl($primaryUrl)) {
        $imgIns = $pdo->prepare('INSERT INTO property_images (property_id, image_url, caption, is_primary, sort_order) VALUES (?, ?, ?, 1, 0)');
        $imgIns->execute([$newId, $primaryUrl, substr($title, 0, 140)]);
    }

    $rowStmt = $pdo->prepare('SELECT * FROM properties WHERE id = ? LIMIT 1');
    $rowStmt->execute([$newId]);
    respond(['property' => hydrateProperties($pdo, [$rowStmt->fetch()])[0]], 201);
}

if ($method === 'PUT' && preg_match('#^/admin/properties/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();

    $sets = [];
    $params = [];
    if (isset($body['title'])) { $sets[] = 'title = ?'; $params[] = substr(trim((string)$body['title']), 0, 140); }
    if (isset($body['description'])) { $sets[] = 'description = ?'; $params[] = substr(trim((string)$body['description']), 0, 5000); }
    if (isset($body['price']) && is_numeric($body['price'])) { $sets[] = 'price = ?'; $params[] = (float)$body['price']; }
    if (isset($body['location'])) { $sets[] = 'location = ?'; $params[] = substr(trim((string)$body['location']), 0, 120); }
    if (isset($body['address'])) { $sets[] = 'address = ?'; $params[] = substr(trim((string)$body['address']), 0, 220); }
    if (isset($body['propertyTypeId']) && parseId($body['propertyTypeId'])) { $sets[] = 'property_type_id = ?'; $params[] = parseId($body['propertyTypeId']); }
    if (isset($body['bedrooms']) && is_numeric($body['bedrooms'])) { $sets[] = 'bedrooms = ?'; $params[] = max(0, (int)$body['bedrooms']); }
    if (isset($body['bathrooms']) && is_numeric($body['bathrooms'])) { $sets[] = 'bathrooms = ?'; $params[] = max(0, (int)$body['bathrooms']); }
    if (isset($body['areaSqm']) && is_numeric($body['areaSqm'])) { $sets[] = 'area_sqm = ?'; $params[] = max(1, (int)$body['areaSqm']); }
    if (isset($body['parkingSpaces']) && is_numeric($body['parkingSpaces'])) { $sets[] = 'parking_spaces = ?'; $params[] = max(0, (int)$body['parkingSpaces']); }
    if (isset($body['status']) && in_array($body['status'], ['For Sale', 'For Rent', 'Sold', 'Rented'], true)) { $sets[] = 'status = ?'; $params[] = $body['status']; }
    if (array_key_exists('isFeatured', $body)) { $sets[] = 'is_featured = ?'; $params[] = !empty($body['isFeatured']) ? 1 : 0; }
    if (array_key_exists('yearBuilt', $body)) {
        $sets[] = 'year_built = ?';
        $params[] = ($body['yearBuilt'] === '' || $body['yearBuilt'] === null) ? null : (int)$body['yearBuilt'];
    }

    if (count($sets) > 0) {
        $params[] = $id;
        $upd = $pdo->prepare('UPDATE properties SET ' . implode(', ', $sets) . ' WHERE id = ?');
        $upd->execute($params);
    }

    $stmt = $pdo->prepare('SELECT * FROM properties WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('Property not found.', 404);
    respond(['property' => hydrateProperties($pdo, [$row])[0]]);
}

if ($method === 'DELETE' && preg_match('#^/admin/properties/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $imgStmt = $pdo->prepare('SELECT image_url FROM property_images WHERE property_id = ?');
    $imgStmt->execute([$id]);
    $imgs = $imgStmt->fetchAll(PDO::FETCH_COLUMN);

    $del = $pdo->prepare('DELETE FROM properties WHERE id = ?');
    $del->execute([$id]);
    if ($del->rowCount() === 0) fail('Property not found.', 404);

    foreach ($imgs as $u) removeLocalUpload((string)$u);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin Images ---
if ($method === 'POST' && preg_match('#^/admin/properties/(\d+)/images$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $propertyId = (int)$m[1];
    $chk = $pdo->prepare('SELECT id FROM properties WHERE id = ? LIMIT 1');
    $chk->execute([$propertyId]);
    if (!$chk->fetch()) fail('Property not found.', 404);

    $existingStmt = $pdo->prepare('SELECT is_primary FROM property_images WHERE property_id = ?');
    $existingStmt->execute([$propertyId]);
    $existing = $existingStmt->fetchAll();
    $hasPrimary = false;
    foreach ($existing as $ex) {
        if ((int)$ex['is_primary'] === 1) { $hasPrimary = true; break; }
    }
    $sortOrder = count($existing);
    $caption = substr(trim((string)($_POST['caption'] ?? '')), 0, 200);
    $directUrl = trim((string)($_POST['imageUrl'] ?? ''));

    $allowedMime = [
        'image/jpeg' => '.jpg',
        'image/png' => '.png',
        'image/webp' => '.webp',
    ];
    $inserted = [];

    if (!is_dir(UPLOADS_DIR)) {
        @mkdir(UPLOADS_DIR, 0755, true);
    }

    // Normalize single or multi-file uploads under field name "images"
    $files = [];
    if (isset($_FILES['images'])) {
        $f = $_FILES['images'];
        if (is_array($f['name'])) {
            for ($i = 0; $i < count($f['name']); $i++) {
                $files[] = [
                    'name' => $f['name'][$i],
                    'tmp_name' => $f['tmp_name'][$i],
                    'error' => $f['error'][$i],
                    'size' => $f['size'][$i],
                ];
            }
        } else {
            $files[] = $f;
        }
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    foreach ($files as $file) {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) continue;
        if (($file['size'] ?? 0) > 5 * 1024 * 1024) fail('Each image must be 5 MB or smaller.');
        $mime = $finfo ? finfo_file($finfo, $file['tmp_name']) : '';
        if (!isset($allowedMime[$mime])) fail('Only JPEG, PNG, and WebP images are allowed.');

        $ext = $allowedMime[$mime];
        $filename = bin2hex(random_bytes(16)) . $ext;
        $dest = UPLOADS_DIR . DIRECTORY_SEPARATOR . $filename;
        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            fail('Unable to save uploaded image.', 500);
        }

        $isPrimary = (!$hasPrimary && count($inserted) === 0) ? 1 : 0;
        $imgCap = $caption !== '' ? $caption : substr((string)$file['name'], 0, 120);
        $ins = $pdo->prepare('INSERT INTO property_images (property_id, image_url, caption, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        $ins->execute([$propertyId, '/uploads/' . $filename, $imgCap, $isPrimary, $sortOrder + count($inserted)]);
        $inserted[] = [
            'id' => (int)$pdo->lastInsertId(),
            'propertyId' => $propertyId,
            'imageUrl' => '/uploads/' . $filename,
            'caption' => $imgCap,
            'isPrimary' => $isPrimary === 1,
            'sortOrder' => $sortOrder + count($inserted),
        ];
    }
    if ($finfo) finfo_close($finfo);

    if ($directUrl !== '') {
        if (!isSafeImageUrl($directUrl)) fail('Please provide a valid HTTP(S) or local image URL.');
        $isPrimary = (!$hasPrimary && count($inserted) === 0) ? 1 : 0;
        $imgCap = $caption !== '' ? $caption : 'Property photograph';
        $ins = $pdo->prepare('INSERT INTO property_images (property_id, image_url, caption, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        $ins->execute([$propertyId, $directUrl, $imgCap, $isPrimary, $sortOrder + count($inserted)]);
        $inserted[] = [
            'id' => (int)$pdo->lastInsertId(),
            'propertyId' => $propertyId,
            'imageUrl' => $directUrl,
            'caption' => $imgCap,
            'isPrimary' => $isPrimary === 1,
            'sortOrder' => $sortOrder + count($inserted),
        ];
    }

    if (count($inserted) === 0) {
        fail('Please select at least one image file or provide an image URL.');
    }
    respond(['images' => $inserted], 201);
}

if ($method === 'PATCH' && preg_match('#^/admin/images/(\d+)/primary$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $imageId = (int)$m[1];
    $stmt = $pdo->prepare('SELECT * FROM property_images WHERE id = ? LIMIT 1');
    $stmt->execute([$imageId]);
    $img = $stmt->fetch();
    if (!$img) fail('Image not found.', 404);

    $pdo->prepare('UPDATE property_images SET is_primary = 0 WHERE property_id = ?')->execute([(int)$img['property_id']]);
    $pdo->prepare('UPDATE property_images SET is_primary = 1 WHERE id = ?')->execute([$imageId]);
    respond(['image' => [
        'id' => $imageId,
        'propertyId' => (int)$img['property_id'],
        'imageUrl' => $img['image_url'],
        'caption' => $img['caption'],
        'isPrimary' => true,
        'sortOrder' => (int)$img['sort_order'],
    ]]);
}

if ($method === 'DELETE' && preg_match('#^/admin/images/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $imageId = (int)$m[1];
    $stmt = $pdo->prepare('SELECT * FROM property_images WHERE id = ? LIMIT 1');
    $stmt->execute([$imageId]);
    $img = $stmt->fetch();
    if (!$img) fail('Image not found.', 404);

    $pdo->prepare('DELETE FROM property_images WHERE id = ?')->execute([$imageId]);
    removeLocalUpload((string)$img['image_url']);

    if ((int)$img['is_primary'] === 1) {
        $next = $pdo->prepare('SELECT id FROM property_images WHERE property_id = ? ORDER BY sort_order ASC, id ASC LIMIT 1');
        $next->execute([(int)$img['property_id']]);
        $nextId = $next->fetchColumn();
        if ($nextId !== false) {
            $pdo->prepare('UPDATE property_images SET is_primary = 1 WHERE id = ?')->execute([(int)$nextId]);
        }
    }
    respond(['deleted' => true, 'id' => $imageId]);
}

// --- Admin Users ---
if ($method === 'GET' && $route === '/admin/users') {
    requireAdmin();
    $rows = getDb()->query('SELECT * FROM users ORDER BY created_at DESC')->fetchAll();
    respond(['users' => array_map('serializeUser', $rows)]);
}

if ($method === 'PATCH' && preg_match('#^/admin/users/(\d+)$#', $route, $m)) {
    $admin = requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();

    if ($id === (int)$admin['id']) {
        if (($body['role'] ?? '') === 'customer') fail('You cannot remove your own administrator role.');
        if (array_key_exists('isActive', $body) && !$body['isActive']) fail('You cannot deactivate your own account.');
    }

    $sets = [];
    $params = [];
    if (isset($body['fullName'])) { $sets[] = 'full_name = ?'; $params[] = substr(trim((string)$body['fullName']), 0, 120); }
    if (isset($body['phone'])) { $sets[] = 'phone = ?'; $params[] = substr(trim((string)$body['phone']), 0, 40); }
    if (isset($body['role']) && in_array($body['role'], ['admin', 'customer'], true)) { $sets[] = 'role = ?'; $params[] = $body['role']; }
    if (array_key_exists('isActive', $body)) { $sets[] = 'is_active = ?'; $params[] = !empty($body['isActive']) ? 1 : 0; }

    if (count($sets) > 0) {
        $params[] = $id;
        $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('User not found.', 404);
    respond(['user' => serializeUser($row)]);
}

if ($method === 'DELETE' && preg_match('#^/admin/users/(\d+)$#', $route, $m)) {
    $admin = requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    if ($id === (int)$admin['id']) fail('You cannot delete your own administrator account.');
    $del = $pdo->prepare('DELETE FROM users WHERE id = ?');
    $del->execute([$id]);
    if ($del->rowCount() === 0) fail('User not found.', 404);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin Inquiries ---
if ($method === 'GET' && $route === '/admin/inquiries') {
    requireAdmin();
    $rows = getDb()->query('
        SELECT i.*, p.title AS property_title, p.slug AS property_slug, p.location AS property_location
        FROM inquiries i
        INNER JOIN properties p ON p.id = i.property_id
        ORDER BY i.created_at DESC
    ')->fetchAll();
    respond([
        'inquiries' => array_map(fn($r) => [
            'id' => (int)$r['id'],
            'propertyId' => (int)$r['property_id'],
            'propertyTitle' => $r['property_title'],
            'propertySlug' => $r['property_slug'],
            'propertyLocation' => $r['property_location'],
            'userId' => $r['user_id'] !== null ? (int)$r['user_id'] : null,
            'fullName' => $r['full_name'],
            'email' => $r['email'],
            'phone' => $r['phone'],
            'message' => $r['message'],
            'preferredDate' => $r['preferred_date'],
            'status' => $r['status'],
            'adminNotes' => $r['admin_notes'],
            'createdAt' => isoDate($r['created_at'] ?? null),
        ], $rows),
    ]);
}

if ($method === 'PATCH' && preg_match('#^/admin/inquiries/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();
    $sets = [];
    $params = [];
    if (isset($body['status']) && in_array($body['status'], ['New', 'In Review', 'Scheduled', 'Closed'], true)) {
        $sets[] = 'status = ?'; $params[] = $body['status'];
    }
    if (isset($body['adminNotes'])) {
        $sets[] = 'admin_notes = ?'; $params[] = substr(trim((string)$body['adminNotes']), 0, 2000);
    }
    if (count($sets) > 0) {
        $params[] = $id;
        $pdo->prepare('UPDATE inquiries SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    }
    $stmt = $pdo->prepare('SELECT * FROM inquiries WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('Inquiry not found.', 404);
    respond(['inquiry' => $row]);
}

if ($method === 'DELETE' && preg_match('#^/admin/inquiries/(\d+)$#', $route, $m)) {
    requireAdmin();
    $id = (int)$m[1];
    $del = getDb()->prepare('DELETE FROM inquiries WHERE id = ?');
    $del->execute([$id]);
    if ($del->rowCount() === 0) fail('Inquiry not found.', 404);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin Reviews ---
if ($method === 'GET' && $route === '/admin/reviews') {
    requireAdmin();
    $rows = getDb()->query('
        SELECT r.*, p.title AS property_title
        FROM reviews r
        LEFT JOIN properties p ON p.id = r.property_id
        ORDER BY r.created_at DESC
    ')->fetchAll();
    respond([
        'reviews' => array_map(fn($r) => [
            'id' => (int)$r['id'],
            'propertyId' => $r['property_id'] !== null ? (int)$r['property_id'] : null,
            'propertyTitle' => $r['property_title'],
            'authorName' => $r['author_name'],
            'authorRole' => $r['author_role'],
            'rating' => (int)$r['rating'],
            'comment' => $r['comment'],
            'isPublished' => (int)$r['is_published'] === 1,
            'isDemo' => (int)$r['is_demo'] === 1,
            'createdAt' => isoDate($r['created_at'] ?? null),
        ], $rows),
    ]);
}

if ($method === 'POST' && $route === '/admin/reviews') {
    requireAdmin();
    $pdo = getDb();
    $body = jsonBody();
    $authorName = trim((string)($body['authorName'] ?? ''));
    $authorRole = trim((string)($body['authorRole'] ?? 'Client (Demo)'));
    $rating = max(1, min(5, (int)($body['rating'] ?? 5)));
    $comment = trim((string)($body['comment'] ?? ''));
    $isPublished = array_key_exists('isPublished', $body) ? (!empty($body['isPublished']) ? 1 : 0) : 1;
    $isDemo = !empty($body['isDemo']) ? 1 : 0;
    $propertyId = isset($body['propertyId']) ? parseId($body['propertyId']) : null;

    if (strlen($authorName) < 2 || strlen($comment) < 10) fail('Invalid review data.');
    $ins = $pdo->prepare('INSERT INTO reviews (property_id, author_name, author_role, rating, comment, is_published, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $ins->execute([$propertyId, substr($authorName, 0, 120), substr($authorRole, 0, 100), $rating, substr($comment, 0, 1500), $isPublished, $isDemo]);
    $stmt = $pdo->prepare('SELECT * FROM reviews WHERE id = ? LIMIT 1');
    $stmt->execute([(int)$pdo->lastInsertId()]);
    respond(['review' => $stmt->fetch()], 201);
}

if ($method === 'PATCH' && preg_match('#^/admin/reviews/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();
    $sets = [];
    $params = [];
    if (isset($body['authorName'])) { $sets[] = 'author_name = ?'; $params[] = substr(trim((string)$body['authorName']), 0, 120); }
    if (isset($body['authorRole'])) { $sets[] = 'author_role = ?'; $params[] = substr(trim((string)$body['authorRole']), 0, 100); }
    if (isset($body['rating']) && is_numeric($body['rating'])) { $sets[] = 'rating = ?'; $params[] = max(1, min(5, (int)$body['rating'])); }
    if (isset($body['comment'])) { $sets[] = 'comment = ?'; $params[] = substr(trim((string)$body['comment']), 0, 1500); }
    if (array_key_exists('isPublished', $body)) { $sets[] = 'is_published = ?'; $params[] = !empty($body['isPublished']) ? 1 : 0; }
    if (array_key_exists('isDemo', $body)) { $sets[] = 'is_demo = ?'; $params[] = !empty($body['isDemo']) ? 1 : 0; }
    if (count($sets) > 0) {
        $params[] = $id;
        $pdo->prepare('UPDATE reviews SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    }
    $stmt = $pdo->prepare('SELECT * FROM reviews WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('Review not found.', 404);
    respond(['review' => $row]);
}

if ($method === 'DELETE' && preg_match('#^/admin/reviews/(\d+)$#', $route, $m)) {
    requireAdmin();
    $id = (int)$m[1];
    getDb()->prepare('DELETE FROM reviews WHERE id = ?')->execute([$id]);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin FAQs ---
if ($method === 'GET' && $route === '/admin/faqs') {
    requireAdmin();
    $rows = getDb()->query('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC')->fetchAll();
    respond([
        'faqs' => array_map(fn($f) => [
            'id' => (int)$f['id'],
            'category' => $f['category'],
            'question' => $f['question'],
            'answer' => $f['answer'],
            'sortOrder' => (int)$f['sort_order'],
            'isPublished' => (int)$f['is_published'] === 1,
        ], $rows),
    ]);
}

if ($method === 'POST' && $route === '/admin/faqs') {
    requireAdmin();
    $pdo = getDb();
    $body = jsonBody();
    $category = trim((string)($body['category'] ?? 'General'));
    $question = trim((string)($body['question'] ?? ''));
    $answer = trim((string)($body['answer'] ?? ''));
    $sortOrder = max(0, (int)($body['sortOrder'] ?? 0));
    $isPublished = array_key_exists('isPublished', $body) ? (!empty($body['isPublished']) ? 1 : 0) : 1;

    if (strlen($question) < 5 || strlen($answer) < 10) fail('Invalid FAQ data.');
    $ins = $pdo->prepare('INSERT INTO faqs (category, question, answer, sort_order, is_published) VALUES (?, ?, ?, ?, ?)');
    $ins->execute([substr($category, 0, 80), substr($question, 0, 300), substr($answer, 0, 2500), $sortOrder, $isPublished]);
    $stmt = $pdo->prepare('SELECT * FROM faqs WHERE id = ? LIMIT 1');
    $stmt->execute([(int)$pdo->lastInsertId()]);
    respond(['faq' => $stmt->fetch()], 201);
}

if ($method === 'PATCH' && preg_match('#^/admin/faqs/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();
    $sets = [];
    $params = [];
    if (isset($body['category'])) { $sets[] = 'category = ?'; $params[] = substr(trim((string)$body['category']), 0, 80); }
    if (isset($body['question'])) { $sets[] = 'question = ?'; $params[] = substr(trim((string)$body['question']), 0, 300); }
    if (isset($body['answer'])) { $sets[] = 'answer = ?'; $params[] = substr(trim((string)$body['answer']), 0, 2500); }
    if (isset($body['sortOrder']) && is_numeric($body['sortOrder'])) { $sets[] = 'sort_order = ?'; $params[] = max(0, (int)$body['sortOrder']); }
    if (array_key_exists('isPublished', $body)) { $sets[] = 'is_published = ?'; $params[] = !empty($body['isPublished']) ? 1 : 0; }
    if (count($sets) > 0) {
        $params[] = $id;
        $pdo->prepare('UPDATE faqs SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    }
    $stmt = $pdo->prepare('SELECT * FROM faqs WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('FAQ not found.', 404);
    respond(['faq' => $row]);
}

if ($method === 'DELETE' && preg_match('#^/admin/faqs/(\d+)$#', $route, $m)) {
    requireAdmin();
    $id = (int)$m[1];
    getDb()->prepare('DELETE FROM faqs WHERE id = ?')->execute([$id]);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin Contact Messages ---
if ($method === 'GET' && $route === '/admin/contact-messages') {
    requireAdmin();
    $rows = getDb()->query('SELECT * FROM contact_messages ORDER BY created_at DESC')->fetchAll();
    respond([
        'messages' => array_map(fn($m) => [
            'id' => (int)$m['id'],
            'fullName' => $m['full_name'],
            'email' => $m['email'],
            'phone' => $m['phone'],
            'subject' => $m['subject'],
            'message' => $m['message'],
            'status' => $m['status'],
            'createdAt' => isoDate($m['created_at'] ?? null),
        ], $rows),
    ]);
}

if ($method === 'PATCH' && preg_match('#^/admin/contact-messages/(\d+)$#', $route, $m)) {
    requireAdmin();
    $pdo = getDb();
    $id = (int)$m[1];
    $body = jsonBody();
    $status = (string)($body['status'] ?? '');
    if (!in_array($status, ['Unread', 'Read', 'Replied'], true)) fail('Invalid status.');
    $pdo->prepare('UPDATE contact_messages SET status = ? WHERE id = ?')->execute([$status, $id]);
    $stmt = $pdo->prepare('SELECT * FROM contact_messages WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) fail('Message not found.', 404);
    respond(['message' => $row]);
}

if ($method === 'DELETE' && preg_match('#^/admin/contact-messages/(\d+)$#', $route, $m)) {
    requireAdmin();
    $id = (int)$m[1];
    getDb()->prepare('DELETE FROM contact_messages WHERE id = ?')->execute([$id]);
    respond(['deleted' => true, 'id' => $id]);
}

// --- Admin Settings ---
if ($method === 'GET' && $route === '/admin/settings') {
    requireAdmin();
    $rows = getDb()->query('SELECT * FROM settings ORDER BY group_name ASC, id ASC')->fetchAll();
    respond(['settings' => array_map('serializeSettingRow', $rows)]);
}

if ($method === 'PATCH' && $route === '/admin/settings') {
    requireAdmin();
    $pdo = getDb();
    $body = jsonBody();
    $updates = $body['updates'] ?? null;
    if (!is_array($updates)) fail('Invalid settings update payload.');

    $stmt = $pdo->prepare('
        INSERT INTO settings (`key`, `value`, group_name, label)
        VALUES (?, ?, "general", ?)
        ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)
    ');
    foreach ($updates as $item) {
        if (!is_array($item) || empty($item['key'])) continue;
        $k = substr(trim((string)$item['key']), 0, 100);
        $v = substr((string)($item['value'] ?? ''), 0, 4000);
        $stmt->execute([$k, $v, $k]);
    }
    $rows = $pdo->query('SELECT * FROM settings ORDER BY group_name ASC, id ASC')->fetchAll();
    respond(['settings' => array_map('serializeSettingRow', $rows), 'message' => 'Settings saved successfully.']);
}

fail('API endpoint not found.', 404);
