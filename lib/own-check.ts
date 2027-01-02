import { type JWTVerifyGetKey, createRemoteJWKSet, jwtVerify } from "jose";

/** Where the daily check puts the pass it gets from GitHub. */
export const PASS_HEADER = "x-splitbrr-check";
/** Who the pass is for, so one meant for another service doesn't work here. */
export const PASS_AUDIENCE = "splitbrr-live-check";

const github = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));

/**
 * Whether a request comes from this project's own workflow on GitHub, which tests the live app with an
 * automated browser. GitHub signs a pass for it that lasts a few minutes, so there is no secret to keep or leak.
 */
export async function isOwnCheck({ headers }: Request, keys: JWTVerifyGetKey = github) {
  const pass = headers.get(PASS_HEADER);
  if (!pass) return false;
  try {
    const { payload } = await jwtVerify(pass, keys, {
      issuer: "https://token.actions.githubusercontent.com",
      audience: PASS_AUDIENCE,
      algorithms: ["RS256"],
    });
    return payload.repository === "AutoTampan/splitbrr" && payload.ref === "refs/heads/main";
  } catch {
    return false;
  }
}
