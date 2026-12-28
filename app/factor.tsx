"use client";
import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import Brand from "./brand";
export function Factor({
  client,
  children,
}: {
  client: SupabaseClient;
  children: React.ReactNode;
}) {
  const [factor, F] = useState(""),
    [qr, Q] = useState(""),
    [ready, R] = useState(false),
    [busy, B] = useState(false),
    [notice, N] = useState("");
  useEffect(() => {
    let active = true;
    client.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      if (!active) return;
      if (!data)
        return N("Unable to verify your security level. Please reload.");
      if (data.nextLevel === "aal2" && data.currentLevel !== "aal2") {
        client.auth.mfa.listFactors().then(({ data }) => {
          if (!active) return;
          const id = data?.totp[0]?.id;
          if (id) F(id);
          else N("Unable to load authenticator. Please reload.");
        });
      } else R(true);
    });
    return () => {
      active = false;
    };
  }, [client]);
  const [allowed, allow] = useState(false);
  useEffect(() => {
    let current = true;
    if (ready && !factor)
      client.rpc("studio_owner").then(({ data }) => {
        if (current) {
          if (data === true) allow(true);
          else N("Access denied.");
        }
      });
    return () => {
      current = false;
    };
  }, [client, ready, factor]);
  if (allowed && ready && !factor)
    return (
      <>
        {children}
        <div className="securityBar">
          <a href="/copyright.txt">© BhuiyanLab</a>
          <button
            disabled={busy}
            onClick={async () => {
              B(true);
              N("");
              try {
                const { data } = await client.auth.mfa.listFactors();
                if (!data) throw Error();
                if (data.totp.length) return N("Authenticator enabled.");
                const { data: setup } = await client.auth.mfa.enroll({
                  factorType: "totp",
                  issuer: "BhuiyanLab",
                });
                if (!setup) throw Error();
                Q(setup.totp.qr_code);
                F(setup.id);
              } catch {
                N("Could not start setup. Please try again.");
              } finally {
                B(false);
              }
            }}
          >
            Two-step verification
          </button>
          <span role="status">{notice}</span>
        </div>
      </>
    );
  return (
    <main className="login">
      <article>
        <Brand />
        <h2>Verify sign-in</h2>
        {qr && (
          <>
            <p>
              Scan with your authenticator app. Keep access to this app for
              future sign-ins.
            </p>
            <img alt="Authenticator setup" src={qr} />
          </>
        )}
        {factor && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              B(true);
              const code = String(new FormData(e.currentTarget).get("code"));
              try {
                const { error } = await client.auth.mfa.challengeAndVerify({
                  factorId: factor,
                  code,
                });
                if (error) throw error;
                N("Authenticator enabled.");
                R(true);
                Q("");
                F("");
              } catch {
                N("Verification failed. Use a fresh code.");
              } finally {
                B(false);
              }
            }}
          >
            <input
              name="code"
              placeholder="6-digit authenticator code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
            <button disabled={busy}>Verify</button>
          </form>
        )}
        <p role="status">{notice}</p>
        <button
          onClick={async () => {
            if (qr) await client.auth.mfa.unenroll({ factorId: factor });
            await client.auth.signOut({ scope: "local" });
          }}
        >
          Sign out
        </button>
      </article>
    </main>
  );
}
