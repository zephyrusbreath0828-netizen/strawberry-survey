-- AgentBase workspace schema (PostgreSQL). Names are unqualified:
-- run with the target schema first on search_path.

CREATE TABLE "cultivars" ("id" text NOT NULL, "name" text NOT NULL, "name_kana" text, "breeder" text, "note" text, "_agentdb_created_by" text, "_agentdb_created_at" timestamp with time zone, "_agentdb_updated_by" text, "_agentdb_updated_at" timestamp with time zone, PRIMARY KEY ("id"));
CREATE TABLE "lines" ("id" text NOT NULL, "cultivar_id" text, "name" text, "note" text, "_agentdb_created_by" text, "_agentdb_created_at" timestamp with time zone, "_agentdb_updated_by" text, "_agentdb_updated_at" timestamp with time zone, PRIMARY KEY ("id"));
CREATE TABLE "plants" ("id" text NOT NULL, "trial_id" text, "cultivar_id" text, "line_id" text, "plot" text, "transplant_date" date, "note" text, "_agentdb_created_by" text, "_agentdb_created_at" timestamp with time zone, "_agentdb_updated_by" text, "_agentdb_updated_at" timestamp with time zone, PRIMARY KEY ("id"));
CREATE TABLE "surveys" ("id" text NOT NULL, "plant_id" text NOT NULL, "survey_date" date NOT NULL, "surveyor" text NOT NULL, "growth_stage" text, "leaf_age" numeric(6,1), "attached_leaves" numeric(6,1), "plant_height" numeric(6,1), "canopy_height" numeric(6,1), "petiole_length" numeric(6,1), "petiole_diameter" numeric(6,1), "leaflet_length" numeric(6,1), "leaflet_width" numeric(6,1), "crown_diameter" numeric(6,1), "spad" numeric(6,1), "flower_bud_date" date, "flowering_date" date, "flower_count" integer, "fruit_set_count" integer, "harvest_date" date, "fruit_count" integer, "total_yield" numeric(8,1), "marketable_count" integer, "marketable_yield" numeric(8,1), "avg_fruit_weight" numeric(8,2), "avg_weight_manual" boolean DEFAULT false NOT NULL, "brix" numeric(5,1), "dry_matter" numeric(5,1), "notes" text, "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL, "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL, "_agentdb_created_by" text, "_agentdb_created_at" timestamp with time zone, "_agentdb_updated_by" text, "_agentdb_updated_at" timestamp with time zone, PRIMARY KEY ("id"));
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_plant_id_survey_date_key" UNIQUE (plant_id, survey_date);
CREATE TABLE "trials" ("id" text NOT NULL, "name" text NOT NULL, "location" text, "cropping_type" text, "transplant_date" date, "note" text, "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL, "_agentdb_created_by" text, "_agentdb_created_at" timestamp with time zone, "_agentdb_updated_by" text, "_agentdb_updated_at" timestamp with time zone, PRIMARY KEY ("id"));

-- Foreign keys (after the data, if you load sample-data.json).
ALTER TABLE "lines" ADD CONSTRAINT "lines_cultivar_id_fkey" FOREIGN KEY (cultivar_id) REFERENCES cultivars(id);
ALTER TABLE "plants" ADD CONSTRAINT "plants_trial_id_fkey" FOREIGN KEY (trial_id) REFERENCES trials(id);
ALTER TABLE "plants" ADD CONSTRAINT "plants_cultivar_id_fkey" FOREIGN KEY (cultivar_id) REFERENCES cultivars(id);
ALTER TABLE "plants" ADD CONSTRAINT "plants_line_id_fkey" FOREIGN KEY (line_id) REFERENCES lines(id);
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_plant_id_fkey" FOREIGN KEY (plant_id) REFERENCES plants(id);

-- Indexes.
CREATE INDEX surveys_date_idx ON surveys USING btree (survey_date);
CREATE INDEX surveys_plant_idx ON surveys USING btree (plant_id);
