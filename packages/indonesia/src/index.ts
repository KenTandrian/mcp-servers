import { createIndonesiaHttpServer } from './http.ts';

export { createIndonesiaHttpServer } from './http.ts';
export {
  ALL_MODULES,
  createIndonesiaMcpServer,
  INDONESIA_MCP_INSTRUCTIONS,
  INDONESIA_MCP_VERSION,
  type ModuleId,
  parseModules,
} from './server.ts';
export { handleHealthRequest, handleMcpRequest } from './web.ts';

const server = createIndonesiaHttpServer();

export default server;
