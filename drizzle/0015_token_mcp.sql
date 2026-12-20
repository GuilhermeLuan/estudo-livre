CREATE TABLE "token_mcp" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"prefixo" text NOT NULL,
	"hash" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_uso_em" timestamp with time zone,
	"revogado_em" timestamp with time zone,
	CONSTRAINT "token_mcp_hash_unique" UNIQUE("hash")
);
--> statement-breakpoint
ALTER TABLE "token_mcp" ADD CONSTRAINT "token_mcp_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "token_mcp_usuario" ON "token_mcp" USING btree ("usuario_id");