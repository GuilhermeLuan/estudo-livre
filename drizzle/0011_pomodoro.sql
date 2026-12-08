CREATE TABLE "configuracao" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"meta_padrao_minutos" integer
);
--> statement-breakpoint
ALTER TABLE "cronometro" ADD COLUMN "meta_minutos" integer;--> statement-breakpoint
ALTER TABLE "configuracao" ADD CONSTRAINT "configuracao_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;