import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Controller, Module, Post, Body } from "@nestjs/common";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { Pool } from "pg";
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 4000,
});
@Controller()
class Enquiries {
  @Post()
  async add(@Body() data: { email: string; brief: string; service: string }) {
    await pool.query(
      "INSERT INTO website_enquiries (email, brief, service) VALUES ($1,$2,$3)",
      [data.email, data.brief, data.service],
    );
    return { ok: true };
  }
}
@Module({ controllers: [Enquiries] })
class Inbox {}
async function init() {
  const app = await NestFactory.create<NestFastifyApplication>(
    Inbox,
    new FastifyAdapter(),
    { logger: false, abortOnError: false },
  );
  await app.init();
  return app;
}
let server: ReturnType<typeof init> | undefined;
export async function POST(req: Request) {
  if (process.env.ENABLE_ENQUIRIES !== "true" || !process.env.DATABASE_URL)
    return new Response(null, { status: 503 });
  if (
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 8192
  )
    return new Response(null, { status: 400 });
  const data = await req.json().catch(() => null);
  if (
    !data ||
    typeof data.email !== "string" ||
    data.email.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(data.email) ||
    typeof data.brief !== "string" ||
    !data.brief.trim() ||
    data.brief.length > 900 ||
    ![
      "Web development",
      "Mobile apps",
      "Custom software",
      "Managed commerce",
    ].includes(data.service)
  )
    return new Response(null, { status: 400 });
  try {
    const app = await (server ??= init());
    const result = await app.inject({
      method: "POST",
      url: "/",
      payload: { email: data.email, brief: data.brief, service: data.service },
    });
    return new Response(null, {
      status: result.statusCode === 201 ? 201 : 503,
    });
  } catch {
    server = undefined;
    return new Response(null, { status: 503 });
  }
}
