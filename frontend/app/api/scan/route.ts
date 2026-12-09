import { ScanController } from "@backend/controllers/scan.controller";

export async function POST(req: Request) {
  return ScanController.handlePost(req);
}
