import { createIndonesiaHttpServer } from './http.js';

export { createIndonesiaHttpServer } from './http.js';
export {
  ALL_MODULES,
  createIndonesiaMcpServer,
  INDONESIA_MCP_INSTRUCTIONS,
  INDONESIA_MCP_VERSION,
  type ModuleId,
  parseModules,
} from './server.js';
export { handleHealthRequest, handleMcpRequest } from './web.js';

const server = createIndonesiaHttpServer();

export default server;
