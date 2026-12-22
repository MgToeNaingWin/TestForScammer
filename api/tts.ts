import { handleTtsRequest } from '../server/tts';

export const config = { runtime: 'edge' };

export default function handler(request: Request): Promise<Response> {
  return handleTtsRequest(request);
}
