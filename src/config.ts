import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const projectRoot = path.resolve(__dirname, "..");
export const outputDir = path.join(projectRoot, "output");

function loadEnvFile(): void {
  const envPath = path.join(projectRoot, ".env");
  if (!fs.existsSync(envPath)) return;

  fs.readFileSync(envPath, "utf8")
    .split("\n")
    .filter(line => line && !line.startsWith("#"))
    .forEach(line => {
      const [key, ...values] = line.split("=");
      if (key && values.length) {
        process.env[key.trim()] = values.join("=").trim();
      }
    });
}

loadEnvFile();

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

export const config = {
  useResourcePrincipal: process.env.USE_RESOURCE_PRINCIPAL === "true" || process.env.USE_INSTANCE_PRINCIPAL === "true",
  ociConfigFile: process.env.OCI_CONFIG_FILE?.replace("~", os.homedir()) || path.join(os.homedir(), ".oci", "config"),
  ociConfigProfile: process.env.OCI_CONFIG_PROFILE || "DEFAULT",
  genaiEndpoint: process.env.OCI_GENAI_ENDPOINT || "https://inference.generativeai.us-chicago-1.oci.oraclecloud.com",
  compartmentId: process.env.OCI_GENAI_COMPARTMENT_ID!,
  modelId: "ocid1.generativeaimodel.oc1.us-chicago-1.amaaaaaask7dceyap7glytqo3zg3bra7posusrbkl7fxtyft5otxrodvbtsq",
  osNamespace: process.env.OCI_OS_NAMESPACE!,
  osBucket: process.env.OCI_OS_BUCKET!,
  osRegion: process.env.OCI_OS_REGION || "us-chicago-1",
  unsplashKey: process.env.UNSPLASH_ACCESS_KEY || "",
  pexelsKey: process.env.PEXELS_API_KEY || "",
  port: process.env.PORT || 8086,
  apiKey: process.env.API_KEY || "",
};

export function validateConfig(): void {
  if (!config.compartmentId) {
    console.error("[ERROR] OCI_GENAI_COMPARTMENT_ID required");
    process.exit(1);
  }
  if (!config.osNamespace || !config.osBucket) {
    console.error("[ERROR] OCI_OS_NAMESPACE and OCI_OS_BUCKET required");
    process.exit(1);
  }
}

export const log = {
  info: (msg: string, ...args: unknown[]) => console.log(`[INFO] ${msg}`, ...args),
  error: (msg: string, ...args: unknown[]) => console.error(`[ERROR] ${msg}`, ...args),
};
