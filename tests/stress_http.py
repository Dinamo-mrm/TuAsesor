"""
Prueba de estrés y concurrencia HTTP para el frontend modular de Tú Asesor.
Levanta un servidor multihilo local sirviendo web/ y ejecuta 400 peticiones concurrentes
en 20 hilos midiendo latencia p50/p95/p99 y validando 0 errores HTTP.
"""
import concurrent.futures
import functools
import http.client
import http.server
import pathlib
import socketserver
import statistics
import sys
import threading
import time

if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

WEB_DIR = pathlib.Path(__file__).resolve().parent.parent / "web"
PATHS = [
    "/index.html",
    "/styles/main.css",
    "/config.js",
    "/manifest.webmanifest",
    "/sw.js",
    "/assets/icon.svg",
    "/assets/hero-editorial.webp",
    "/src/app.js",
    "/src/core/dom.js",
    "/src/services/api.js",
    "/src/widgets/dashboardWidgets.js",
    "/src/features/views.js",
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def address_string(self):
        return self.client_address[0]

    def log_message(self, format, *args):
        pass


class ThreadedServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    handler = functools.partial(QuietHandler, directory=str(WEB_DIR))
    server = ThreadedServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    workers = 20
    per_worker = 25
    total_requests = workers * per_worker
    latencies = []
    failures = []

    def worker_run(wid: int):
        local_lat = []
        local_fail = []
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            for i in range(per_worker):
                path = PATHS[(wid * per_worker + i) % len(PATHS)]
                t0 = time.perf_counter()
                try:
                    conn.request("GET", path, headers={"Connection": "keep-alive"})
                    resp = conn.getresponse()
                    data = resp.read()
                    ms = (time.perf_counter() - t0) * 1000.0
                    local_lat.append(ms)
                    if resp.status != 200 or len(data) == 0:
                        local_fail.append(f"{path} status={resp.status} len={len(data)}")
                except Exception as exc:
                    ms = (time.perf_counter() - t0) * 1000.0
                    local_lat.append(ms)
                    local_fail.append(f"{path} err={exc}")
                    conn.close()
                    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        finally:
            conn.close()
        return local_lat, local_fail

    t_start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        for lats, fails in ex.map(worker_run, range(workers)):
            latencies.extend(lats)
            failures.extend(fails)
    total_sec = time.perf_counter() - t_start

    server.shutdown()
    server.server_close()

    latencies.sort()
    p50 = statistics.median(latencies)
    p95 = latencies[int(len(latencies) * 0.95) - 1]
    p99 = latencies[int(len(latencies) * 0.99) - 1]
    rps = total_requests / total_sec

    print("=== Prueba de Estrés HTTP (Tú Asesor Web App Shell) ===")
    print(f"Total: {total_requests} req | Concurrencia: {workers} | Tiempo: {total_sec:.2f}s | RPS: {rps:.1f}")
    print(f"Latencia -> p50: {p50:.2f}ms | p95: {p95:.2f}ms | p99: {p99:.2f}ms | Max: {max(latencies):.2f}ms")
    print(f"Errores: {len(failures)}")
    if failures:
        for f in failures[:10]:
            print("  [FAIL]", f)
        sys.exit(1)
    if p95 > 500:
        print(f"  [FAIL] p95 excede SLA 500ms: {p95:.2f}ms")
        sys.exit(1)
    print("STRESS HTTP TEST PASSED (0 ERRORS, p95 < 500ms)")


if __name__ == "__main__":
    main()
