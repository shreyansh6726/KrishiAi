const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const frontendDirectory = __dirname;
const gatewayPort = Number(process.env.PORT) || 5173;
const portals = [
  { name: 'farmer-portal', port: 3001, basePath: '' },
  { name: 'wholesaler-portal', port: 3002, basePath: '/wholesaler-portal' },
];
const children = [];
const sockets = new Set();

function sendError(response, statusCode, message) {
  if (response.headersSent) {
    response.destroy();
    return;
  }

  response.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

function getPortal(pathname) {
  return portals.find(({ basePath }) => (
    basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))
  )) || portals[0];
}

function proxyRequest(request, response, portal) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const targetPath = `${url.pathname}${url.search}`;
  const upstream = http.request({
    hostname: '127.0.0.1',
    port: portal.port,
    method: request.method,
    path: targetPath,
    headers: {
      ...request.headers,
      host: `localhost:${portal.port}`,
      'x-forwarded-host': request.headers.host || '',
      'x-forwarded-proto': 'http',
    },
  });

  upstream.on('response', (upstreamResponse) => {
    response.writeHead(upstreamResponse.statusCode, upstreamResponse.headers);
    upstreamResponse.pipe(response);
  });
  upstream.on('error', (error) => {
    console.error(`Unable to reach ${portal.name} on port ${portal.port}: ${error.message}`);
    sendError(response, 502, `${portal.name} is unavailable. Check the development server output.`);
  });

  request.on('aborted', () => upstream.destroy());
  request.pipe(upstream);
}

function proxyWebSocket(request, socket, head, portal) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const targetPath = `${url.pathname}${url.search}`;
  const upstream = http.request({
    hostname: '127.0.0.1',
    port: portal.port,
    method: request.method,
    path: targetPath,
    headers: {
      ...request.headers,
      host: `localhost:${portal.port}`,
      'x-forwarded-host': request.headers.host || '',
      'x-forwarded-proto': 'http',
    },
  });

  upstream.on('upgrade', (upstreamResponse, upstreamSocket, upstreamHead) => {
    const headers = Object.entries(upstreamResponse.headers)
      .map(([name, value]) => `${name}: ${value}`)
      .join('\r\n');
    socket.write(
      `HTTP/${upstreamResponse.httpVersion} ${upstreamResponse.statusCode} ${upstreamResponse.statusMessage}\r\n${headers}\r\n\r\n`
    );
    if (upstreamHead.length) socket.write(upstreamHead);
    if (head.length) upstreamSocket.write(head);
    socket.pipe(upstreamSocket).pipe(socket);
  });
  upstream.on('response', (upstreamResponse) => {
    socket.end(
      `HTTP/${upstreamResponse.httpVersion} ${upstreamResponse.statusCode} ${upstreamResponse.statusMessage}\r\n\r\n`
    );
  });
  upstream.on('error', (error) => {
    console.error(`Unable to connect ${portal.name} HMR socket: ${error.message}`);
    socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  });
  upstream.end();
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const portal = getPortal(url.pathname);
  proxyRequest(request, response, portal);
});

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const portal = getPortal(url.pathname);
  proxyWebSocket(request, socket, head, portal);
});

server.on('connection', (socket) => {
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));
});

function stop(exitCode = 0) {
  server.close();
  for (const child of children) child.kill();
  for (const socket of sockets) socket.destroy();
  process.exit(exitCode);
}

for (const portal of portals) {
  const appDirectory = path.join(frontendDirectory, portal.name);
  const startScript = path.join(appDirectory, 'node_modules', 'react-scripts', 'scripts', 'start.js');
  const child = spawn(process.execPath, [startScript], {
    cwd: appDirectory,
    stdio: 'inherit',
    env: {
      ...process.env,
      BROWSER: 'none',
      HOST: '127.0.0.1',
      PORT: String(portal.port),
      PUBLIC_URL: portal.basePath || '/',
      REACT_APP_ROUTER_BASENAME: portal.basePath || '/',
      WDS_SOCKET_PATH: `${portal.basePath}/ws`,
      WDS_SOCKET_PORT: String(gatewayPort),
    },
  });

  children.push(child);
  child.on('error', (error) => {
    console.error(`Unable to start ${portal.name}: ${error.message}`);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (process.exitCode === undefined) {
      console.error(`${portal.name} stopped unexpectedly (${signal || `exit code ${code}`}).`);
      stop(code || 1);
    }
  });
}

server.on('error', (error) => {
  console.error(`Unable to start the frontend gateway: ${error.message}`);
  stop(1);
});

server.listen(gatewayPort, '127.0.0.1', () => {
  console.log(`KrishiAI frontend: http://localhost:${gatewayPort}`);
  for (const portal of portals) {
    console.log(`  ${portal.name}: http://localhost:${gatewayPort}${portal.basePath || '/'}`);
  }
});

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
