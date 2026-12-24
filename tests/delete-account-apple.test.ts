import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appleClientSecret,
  appleIdentityOf,
  appleSubject,
  revokeAppleTokens,
  type AppleKeys
} from "../supabase/functions/delete-account/apple.ts";

// A throwaway P-256 key standing in for the .p8 file from Apple.
const makeKeys = async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", pair.privateKey)).toString("base64");
  const keys: AppleKeys = {
    teamId: "TEAM123456",
    keyId: "KEY1234567",
    privateKey: `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----`,
    clientId: "com.mustafagoktas.sweepeat"
  };
  return { keys, publicKey: pair.publicKey };
};
const fakeIdToken = (sub: string) =>
  `x.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.y`;
const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());

test("the client secret is an ES256 JWT Apple can check with the key", async () => {
  const { keys, publicKey } = await makeKeys();
  const jwt = await appleClientSecret(keys, 1_800_000_000);
  const [h, p, s] = jwt.split(".");
  assert.deepEqual(decode(h), { alg: "ES256", kid: "KEY1234567", typ: "JWT" });
  assert.deepEqual(decode(p), {
    iss: "TEAM123456",
    iat: 1_800_000_000,
    exp: 1_800_000_300,
    aud: "https://appleid.apple.com",
    sub: "com.mustafagoktas.sweepeat"
  });
  const ok = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    Buffer.from(s, "base64url"),
    new TextEncoder().encode(`${h}.${p}`)
  );
  assert.equal(ok, true);
});

test("only accounts made with Apple have an Apple identity", () => {
  assert.equal(appleIdentityOf({ identities: [{ provider: "apple", identity_data: { sub: "001.abc" } }] }), "001.abc");
  assert.equal(appleIdentityOf({ identities: [{ provider: "email", id: "x" }] }), null);
  assert.equal(appleIdentityOf({}), null);
  assert.equal(appleSubject(fakeIdToken("001.abc")), "001.abc");
  assert.equal(appleSubject("bozuk"), null);
});

test("account deletion exchanges Apple's code and revokes the refresh token", async () => {
  const { keys } = await makeKeys();
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fakeFetch = (async (url: string, init: { body: string }) => {
    calls.push({ url, body: new URLSearchParams(init.body) });
    if (url.endsWith("/auth/token"))
      return new Response(JSON.stringify({ refresh_token: "r-1", access_token: "a-1", id_token: fakeIdToken("001.abc") }));
    return new Response("", { status: 200 });
  }) as unknown as typeof fetch;

  assert.equal(await revokeAppleTokens("code-1", "001.abc", keys, fakeFetch), "revoked");
  assert.equal(calls[0].url, "https://appleid.apple.com/auth/token");
  assert.equal(calls[0].body.get("code"), "code-1");
  assert.equal(calls[0].body.get("grant_type"), "authorization_code");
  assert.equal(calls[1].url, "https://appleid.apple.com/auth/revoke");
  assert.equal(calls[1].body.get("token"), "r-1");
  assert.equal(calls[1].body.get("token_type_hint"), "refresh_token");
  assert.equal(calls[1].body.get("client_id"), "com.mustafagoktas.sweepeat");
});

test("Apple problems never stop the deletion and another user's code is not used", async () => {
  const { keys } = await makeKeys();
  const answer = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  assert.equal(await revokeAppleTokens(null, "001.abc", keys), "no_code");
  assert.equal(await revokeAppleTokens("code", "001.abc", null), "not_configured");
  assert.equal(await revokeAppleTokens("code", "001.abc", keys, answer(400, { error: "invalid_grant" })), "failed");
  assert.equal(
    await revokeAppleTokens("code", "001.abc", keys, answer(200, { refresh_token: "r", id_token: fakeIdToken("001.other") })),
    "wrong_user"
  );
  const offline = (async () => {
    throw new Error("offline");
  }) as unknown as typeof fetch;
  assert.equal(await revokeAppleTokens("code", "001.abc", keys, offline), "failed");
});
