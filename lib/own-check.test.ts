import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { PASS_AUDIENCE, PASS_HEADER, isOwnCheck } from "./own-check";

const ours = { repository: "AutoTampan/splitbrr", ref: "refs/heads/main" };
let github: CryptoKeyPair;
let keys: ReturnType<typeof createLocalJWKSet>;

type Pass = { claims?: object; issuer?: string; audience?: string; expires?: string; signer?: CryptoKey };
async function ask({ claims, issuer, audience, expires, signer }: Pass = {}) {
  const pass = await new SignJWT({ ...ours, ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "github" })
    .setIssuer(issuer ?? "https://token.actions.githubusercontent.com")
    .setAudience(audience ?? PASS_AUDIENCE)
    .setExpirationTime(expires ?? "5m")
    .sign(signer ?? github.privateKey);
  return isOwnCheck(new Request("https://app.test", { headers: { [PASS_HEADER]: pass } }), keys);
}

beforeAll(async () => {
  github = (await generateKeyPair("RS256")) as CryptoKeyPair;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(github.publicKey)), kid: "github", alg: "RS256" }] });
});

describe("the pass for the daily check", () => {
  it("lets this project's own workflow in", async () => {
    expect(await ask()).toBe(true);
  });

  it.each<[string, Pass]>([
    ["a copy of the repository", { claims: { repository: "someone/splitbrr" } }],
    ["another branch", { claims: { ref: "refs/heads/other" } }],
    ["another service", { audience: "sts.amazonaws.com" }],
    ["another issuer", { issuer: "https://example.com" }],
    ["long ago", { expires: "-10m" }],
  ])("refuses a pass from or for %s", async (_, pass) => {
    expect(await ask(pass)).toBe(false);
  });

  it("refuses a pass someone signed themselves, and no pass at all", async () => {
    const stranger = (await generateKeyPair("RS256")) as CryptoKeyPair;
    expect(await ask({ signer: stranger.privateKey })).toBe(false);
    expect(await isOwnCheck(new Request("https://app.test", { headers: { [PASS_HEADER]: "let me in" } }), keys)).toBe(false);
    expect(await isOwnCheck(new Request("https://app.test"), keys)).toBe(false);
  });
});
