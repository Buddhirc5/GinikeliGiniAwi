// The same rooms on Vercel. /ws is rewritten to this function.
import http from 'node:http';
import { attach } from '../server/rooms.js';
const server = http.createServer((req, res) => { res.writeHead(426, { 'Content-Type':'text/plain' }).end('This address is for the game.'); });
attach(server);
export default server;
