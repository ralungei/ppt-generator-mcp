import * as oci from "oci-sdk";
import * as objectstorage from "oci-objectstorage";
import { config, log } from "./config.js";
import type { Deck } from "./types.js";

async function createAuthProvider(): Promise<oci.common.AuthenticationDetailsProvider> {
  if (config.useResourcePrincipal) {
    return oci.common.ResourcePrincipalAuthenticationDetailsProvider.builder();
  }
  return new oci.common.ConfigFileAuthenticationDetailsProvider(
    config.ociConfigFile,
    config.ociConfigProfile
  );
}

async function createClient(): Promise<objectstorage.ObjectStorageClient> {
  const provider = await createAuthProvider();
  const client = new objectstorage.ObjectStorageClient({ authenticationDetailsProvider: provider });
  client.endpoint = `https://objectstorage.${config.osRegion}.oraclecloud.com`;
  return client;
}

let cachedNamespace: string | null = null;

async function getNamespace(): Promise<string> {
  if (cachedNamespace) return cachedNamespace;

  const client = await createClient();

  // Test: try to get namespace from API (proves basic Object Storage access)
  try {
    log.info(`Testing Object Storage access - getting namespace...`);
    const nsResponse = await client.getNamespace({});
    log.info(`Got namespace from API: ${nsResponse.value}`);

    // Also try to list buckets to test compartment access
    log.info(`Testing bucket list access...`);
    const bucketsResponse = await client.listBuckets({
      namespaceName: nsResponse.value,
      compartmentId: config.compartmentId
    });
    log.info(`Found ${bucketsResponse.items.length} buckets`);
    bucketsResponse.items.forEach(b => log.info(`  - ${b.name}`));

    cachedNamespace = nsResponse.value;
    return cachedNamespace;
  } catch (err: any) {
    log.error(`Object Storage test failed: ${err.message}`);
    // Fall back to env var
    if (config.osNamespace) {
      cachedNamespace = config.osNamespace;
      log.info(`Falling back to namespace from env: ${cachedNamespace}`);
      return cachedNamespace;
    }
    throw err;
  }
}

export async function uploadPptx(filename: string, data: Buffer): Promise<string> {
  const namespace = await getNamespace();
  log.info(`Uploading to: namespace=${namespace}, bucket=${config.osBucket}, region=${config.osRegion}`);
  log.info(`Using Resource Principal: ${config.useResourcePrincipal}`);

  const client = await createClient();
  log.info(`Client endpoint: ${client.endpoint}`);

  try {
    await client.putObject({
      namespaceName: namespace,
      bucketName: config.osBucket,
      objectName: filename,
      putObjectBody: data,
      contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    });
  } catch (err: any) {
    log.error(`putObject failed: ${err.message}`);
    log.error(`Full error: ${JSON.stringify(err, null, 2)}`);
    throw err;
  }

  const expirationDate = new Date();
  expirationDate.setDate(expirationDate.getDate() + 7);

  const parResponse = await client.createPreauthenticatedRequest({
    namespaceName: namespace,
    bucketName: config.osBucket,
    createPreauthenticatedRequestDetails: {
      name: `par-${filename}-${Date.now()}`,
      objectName: filename,
      accessType: objectstorage.models.CreatePreauthenticatedRequestDetails.AccessType.ObjectRead,
      timeExpires: expirationDate
    }
  });

  return `https://objectstorage.${config.osRegion}.oraclecloud.com${parResponse.preauthenticatedRequest.accessUri}`;
}

export async function saveDeck(deck: Deck): Promise<void> {
  const namespace = await getNamespace();
  const client = await createClient();
  const objectName = `decks/${deck.id}.json`;

  await client.putObject({
    namespaceName: namespace,
    bucketName: config.osBucket,
    objectName,
    putObjectBody: Buffer.from(JSON.stringify(deck, null, 2)),
    contentType: "application/json"
  });
}

export async function loadDeck(deckId: string): Promise<Deck | null> {
  const namespace = await getNamespace();
  const client = await createClient();
  const objectName = `decks/${deckId}.json`;

  try {
    const response = await client.getObject({
      namespaceName: namespace,
      bucketName: config.osBucket,
      objectName
    });

    const chunks: Buffer[] = [];
    for await (const chunk of response.value as AsyncIterable<Buffer>) {
      chunks.push(chunk);
    }

    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}
