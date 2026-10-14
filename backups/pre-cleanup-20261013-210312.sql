--
-- PostgreSQL database dump
--

\restrict 4ZKKop9IDRiYfIaPamdrhz4LfjRPLwWXAJtuHFSY9nzVelg3Ej7eNK3zbxk9foI

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.teacher DROP CONSTRAINT IF EXISTS teacher_superior_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_login_key DROP CONSTRAINT IF EXISTS teacher_login_key_teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_login_key DROP CONSTRAINT IF EXISTS teacher_login_key_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher DROP CONSTRAINT IF EXISTS teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher DROP CONSTRAINT IF EXISTS teacher_department_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student DROP CONSTRAINT IF EXISTS student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student DROP CONSTRAINT IF EXISTS student_group_id_fkey;
ALTER TABLE IF EXISTS ONLY public.status DROP CONSTRAINT IF EXISTS status_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.status DROP CONSTRAINT IF EXISTS status_class_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discipline DROP CONSTRAINT IF EXISTS discipline_teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discipline DROP CONSTRAINT IF EXISTS discipline_group_id_fkey;
ALTER TABLE IF EXISTS ONLY public.device_invitation DROP CONSTRAINT IF EXISTS device_invitation_teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.device DROP CONSTRAINT IF EXISTS device_id_fkey;
ALTER TABLE IF EXISTS ONLY public.department DROP CONSTRAINT IF EXISTS department_deanery_id_fkey;
ALTER TABLE IF EXISTS ONLY public.class DROP CONSTRAINT IF EXISTS class_discipline_id_fkey;
ALTER TABLE IF EXISTS ONLY public.auth_session DROP CONSTRAINT IF EXISTS auth_session_user_id_fkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_scheduled_event_invocation_logs DROP CONSTRAINT IF EXISTS hdb_scheduled_event_invocation_logs_event_id_fkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_cron_event_invocation_logs DROP CONSTRAINT IF EXISTS hdb_cron_event_invocation_logs_event_id_fkey;
DROP INDEX IF EXISTS public.teacher_login_key_teacher_idx;
DROP INDEX IF EXISTS public.teacher_login_key_prefix_idx;
DROP INDEX IF EXISTS public.device_invitation_teacher_idx;
DROP INDEX IF EXISTS public.auth_session_user_id_idx;
DROP INDEX IF EXISTS public.auth_session_expires_at_idx;
DROP INDEX IF EXISTS hdb_catalog.hdb_version_one_row;
DROP INDEX IF EXISTS hdb_catalog.hdb_scheduled_event_status;
DROP INDEX IF EXISTS hdb_catalog.hdb_cron_events_unique_scheduled;
DROP INDEX IF EXISTS hdb_catalog.hdb_cron_event_status;
DROP INDEX IF EXISTS hdb_catalog.hdb_cron_event_invocation_event_id;
ALTER TABLE IF EXISTS ONLY public.teacher DROP CONSTRAINT IF EXISTS teacher_pkey;
ALTER TABLE IF EXISTS ONLY public.teacher_login_key DROP CONSTRAINT IF EXISTS teacher_login_key_pkey;
ALTER TABLE IF EXISTS ONLY public.teacher_login_key DROP CONSTRAINT IF EXISTS teacher_login_key_key_hash_key;
ALTER TABLE IF EXISTS ONLY public.study_group DROP CONSTRAINT IF EXISTS study_group_pkey;
ALTER TABLE IF EXISTS ONLY public.study_group DROP CONSTRAINT IF EXISTS study_group_name_key;
ALTER TABLE IF EXISTS ONLY public.student DROP CONSTRAINT IF EXISTS student_pkey;
ALTER TABLE IF EXISTS ONLY public.status DROP CONSTRAINT IF EXISTS status_student_class_uq;
ALTER TABLE IF EXISTS ONLY public.status DROP CONSTRAINT IF EXISTS status_pkey;
ALTER TABLE IF EXISTS ONLY public.discipline DROP CONSTRAINT IF EXISTS discipline_pkey;
ALTER TABLE IF EXISTS ONLY public.device DROP CONSTRAINT IF EXISTS device_pkey;
ALTER TABLE IF EXISTS ONLY public.device_invitation DROP CONSTRAINT IF EXISTS device_invitation_pkey;
ALTER TABLE IF EXISTS ONLY public.device_invitation DROP CONSTRAINT IF EXISTS device_invitation_code_hash_key;
ALTER TABLE IF EXISTS ONLY public.device DROP CONSTRAINT IF EXISTS device_device_uid_key;
ALTER TABLE IF EXISTS ONLY public.department DROP CONSTRAINT IF EXISTS department_pkey;
ALTER TABLE IF EXISTS ONLY public.department DROP CONSTRAINT IF EXISTS department_name_key;
ALTER TABLE IF EXISTS ONLY public.deanery DROP CONSTRAINT IF EXISTS deanery_pkey;
ALTER TABLE IF EXISTS ONLY public.deanery DROP CONSTRAINT IF EXISTS deanery_name_key;
ALTER TABLE IF EXISTS ONLY public.class DROP CONSTRAINT IF EXISTS class_pkey;
ALTER TABLE IF EXISTS ONLY public.auth_session DROP CONSTRAINT IF EXISTS auth_session_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.auth_session DROP CONSTRAINT IF EXISTS auth_session_pkey;
ALTER TABLE IF EXISTS ONLY public.app_user DROP CONSTRAINT IF EXISTS app_user_pkey;
ALTER TABLE IF EXISTS ONLY public.app_user DROP CONSTRAINT IF EXISTS app_user_email_key;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_version DROP CONSTRAINT IF EXISTS hdb_version_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_schema_notifications DROP CONSTRAINT IF EXISTS hdb_schema_notifications_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_scheduled_events DROP CONSTRAINT IF EXISTS hdb_scheduled_events_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_scheduled_event_invocation_logs DROP CONSTRAINT IF EXISTS hdb_scheduled_event_invocation_logs_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_metadata DROP CONSTRAINT IF EXISTS hdb_metadata_resource_version_key;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_metadata DROP CONSTRAINT IF EXISTS hdb_metadata_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_cron_events DROP CONSTRAINT IF EXISTS hdb_cron_events_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_cron_event_invocation_logs DROP CONSTRAINT IF EXISTS hdb_cron_event_invocation_logs_pkey;
ALTER TABLE IF EXISTS ONLY hdb_catalog.hdb_action_log DROP CONSTRAINT IF EXISTS hdb_action_log_pkey;
ALTER TABLE IF EXISTS public.teacher_login_key ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.study_group ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.status ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.discipline ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.device_invitation ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.department ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.deanery ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.class ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.auth_session ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.app_user ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.teacher_login_key_id_seq;
DROP TABLE IF EXISTS public.teacher_login_key;
DROP TABLE IF EXISTS public.teacher;
DROP SEQUENCE IF EXISTS public.study_group_id_seq;
DROP TABLE IF EXISTS public.study_group;
DROP TABLE IF EXISTS public.student;
DROP SEQUENCE IF EXISTS public.status_id_seq;
DROP TABLE IF EXISTS public.status;
DROP SEQUENCE IF EXISTS public.discipline_id_seq;
DROP TABLE IF EXISTS public.discipline;
DROP SEQUENCE IF EXISTS public.device_invitation_id_seq;
DROP TABLE IF EXISTS public.device_invitation;
DROP TABLE IF EXISTS public.device;
DROP SEQUENCE IF EXISTS public.department_id_seq;
DROP TABLE IF EXISTS public.department;
DROP SEQUENCE IF EXISTS public.deanery_id_seq;
DROP TABLE IF EXISTS public.deanery;
DROP SEQUENCE IF EXISTS public.class_id_seq;
DROP TABLE IF EXISTS public.class;
DROP SEQUENCE IF EXISTS public.auth_session_id_seq;
DROP TABLE IF EXISTS public.auth_session;
DROP SEQUENCE IF EXISTS public.app_user_id_seq;
DROP TABLE IF EXISTS public.app_user;
DROP TABLE IF EXISTS hdb_catalog.hdb_version;
DROP TABLE IF EXISTS hdb_catalog.hdb_schema_notifications;
DROP TABLE IF EXISTS hdb_catalog.hdb_scheduled_events;
DROP TABLE IF EXISTS hdb_catalog.hdb_scheduled_event_invocation_logs;
DROP TABLE IF EXISTS hdb_catalog.hdb_metadata;
DROP TABLE IF EXISTS hdb_catalog.hdb_cron_events;
DROP TABLE IF EXISTS hdb_catalog.hdb_cron_event_invocation_logs;
DROP TABLE IF EXISTS hdb_catalog.hdb_action_log;
DROP FUNCTION IF EXISTS public.constellation_throw_error(message text, errcode text);
DROP FUNCTION IF EXISTS hdb_catalog.gen_hasura_uuid();
DROP EXTENSION IF EXISTS pgcrypto;
DROP SCHEMA IF EXISTS hdb_catalog;
--
-- Name: hdb_catalog; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA hdb_catalog;


ALTER SCHEMA hdb_catalog OWNER TO postgres;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: gen_hasura_uuid(); Type: FUNCTION; Schema: hdb_catalog; Owner: postgres
--

CREATE FUNCTION hdb_catalog.gen_hasura_uuid() RETURNS uuid
    LANGUAGE sql
    AS $$select gen_random_uuid()$$;


ALTER FUNCTION hdb_catalog.gen_hasura_uuid() OWNER TO postgres;

--
-- Name: constellation_throw_error(text, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.constellation_throw_error(message text, errcode text) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION '%', message USING ERRCODE = errcode;
END;
$$;


ALTER FUNCTION public.constellation_throw_error(message text, errcode text) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: hdb_action_log; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_action_log (
    id uuid DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    action_name text,
    input_payload jsonb NOT NULL,
    request_headers jsonb NOT NULL,
    session_variables jsonb NOT NULL,
    response_payload jsonb,
    errors jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    response_received_at timestamp with time zone,
    status text NOT NULL,
    CONSTRAINT hdb_action_log_status_check CHECK ((status = ANY (ARRAY['created'::text, 'processing'::text, 'completed'::text, 'error'::text])))
);


ALTER TABLE hdb_catalog.hdb_action_log OWNER TO postgres;

--
-- Name: hdb_cron_event_invocation_logs; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_cron_event_invocation_logs (
    id text DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    event_id text,
    status integer,
    request json,
    response json,
    created_at timestamp with time zone DEFAULT now()
);


ALTER TABLE hdb_catalog.hdb_cron_event_invocation_logs OWNER TO postgres;

--
-- Name: hdb_cron_events; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_cron_events (
    id text DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    trigger_name text NOT NULL,
    scheduled_time timestamp with time zone NOT NULL,
    status text DEFAULT 'scheduled'::text NOT NULL,
    tries integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    next_retry_at timestamp with time zone,
    CONSTRAINT valid_status CHECK ((status = ANY (ARRAY['scheduled'::text, 'locked'::text, 'delivered'::text, 'error'::text, 'dead'::text])))
);


ALTER TABLE hdb_catalog.hdb_cron_events OWNER TO postgres;

--
-- Name: hdb_metadata; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_metadata (
    id integer NOT NULL,
    metadata json NOT NULL,
    resource_version integer DEFAULT 1 NOT NULL
);


ALTER TABLE hdb_catalog.hdb_metadata OWNER TO postgres;

--
-- Name: hdb_scheduled_event_invocation_logs; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_scheduled_event_invocation_logs (
    id text DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    event_id text,
    status integer,
    request json,
    response json,
    created_at timestamp with time zone DEFAULT now()
);


ALTER TABLE hdb_catalog.hdb_scheduled_event_invocation_logs OWNER TO postgres;

--
-- Name: hdb_scheduled_events; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_scheduled_events (
    id text DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    webhook_conf json NOT NULL,
    scheduled_time timestamp with time zone NOT NULL,
    retry_conf json,
    payload json,
    header_conf json,
    status text DEFAULT 'scheduled'::text NOT NULL,
    tries integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    next_retry_at timestamp with time zone,
    comment text,
    CONSTRAINT valid_status CHECK ((status = ANY (ARRAY['scheduled'::text, 'locked'::text, 'delivered'::text, 'error'::text, 'dead'::text])))
);


ALTER TABLE hdb_catalog.hdb_scheduled_events OWNER TO postgres;

--
-- Name: hdb_schema_notifications; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_schema_notifications (
    id integer NOT NULL,
    notification json NOT NULL,
    resource_version integer DEFAULT 1 NOT NULL,
    instance_id uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT hdb_schema_notifications_id_check CHECK ((id = 1))
);


ALTER TABLE hdb_catalog.hdb_schema_notifications OWNER TO postgres;

--
-- Name: hdb_version; Type: TABLE; Schema: hdb_catalog; Owner: postgres
--

CREATE TABLE hdb_catalog.hdb_version (
    hasura_uuid uuid DEFAULT hdb_catalog.gen_hasura_uuid() NOT NULL,
    version text NOT NULL,
    upgraded_on timestamp with time zone NOT NULL,
    cli_state jsonb DEFAULT '{}'::jsonb NOT NULL,
    console_state jsonb DEFAULT '{}'::jsonb NOT NULL,
    ee_client_id text,
    ee_client_secret text
);


ALTER TABLE hdb_catalog.hdb_version OWNER TO postgres;

--
-- Name: app_user; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.app_user (
    id integer CONSTRAINT user_id_not_null NOT NULL,
    email text CONSTRAINT user_email_not_null NOT NULL,
    password_hash text CONSTRAINT user_password_hash_not_null NOT NULL,
    role text CONSTRAINT user_role_not_null NOT NULL,
    CONSTRAINT app_user_role_check CHECK ((role = ANY (ARRAY['ADMIN'::text, 'TEACHER'::text, 'STUDENT'::text])))
);


ALTER TABLE public.app_user OWNER TO postgres;

--
-- Name: app_user_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.app_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.app_user_id_seq OWNER TO postgres;

--
-- Name: app_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.app_user_id_seq OWNED BY public.app_user.id;


--
-- Name: auth_session; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auth_session (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash text NOT NULL,
    user_agent text,
    ip text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone
);


ALTER TABLE public.auth_session OWNER TO postgres;

--
-- Name: auth_session_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.auth_session_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.auth_session_id_seq OWNER TO postgres;

--
-- Name: auth_session_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.auth_session_id_seq OWNED BY public.auth_session.id;


--
-- Name: class; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.class (
    id integer NOT NULL,
    discipline_id integer NOT NULL,
    date date NOT NULL,
    time_start time without time zone NOT NULL,
    time_end time without time zone NOT NULL,
    room text NOT NULL
);


ALTER TABLE public.class OWNER TO postgres;

--
-- Name: class_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.class_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.class_id_seq OWNER TO postgres;

--
-- Name: class_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.class_id_seq OWNED BY public.class.id;


--
-- Name: deanery; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.deanery (
    id integer NOT NULL,
    name text NOT NULL,
    room text,
    phone text
);


ALTER TABLE public.deanery OWNER TO postgres;

--
-- Name: deanery_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.deanery_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.deanery_id_seq OWNER TO postgres;

--
-- Name: deanery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.deanery_id_seq OWNED BY public.deanery.id;


--
-- Name: department; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.department (
    id integer NOT NULL,
    name text NOT NULL,
    deanery_id integer NOT NULL
);


ALTER TABLE public.department OWNER TO postgres;

--
-- Name: department_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.department_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.department_id_seq OWNER TO postgres;

--
-- Name: department_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.department_id_seq OWNED BY public.department.id;


--
-- Name: device; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.device (
    id integer NOT NULL,
    device_uid text NOT NULL,
    open_key text NOT NULL
);


ALTER TABLE public.device OWNER TO postgres;

--
-- Name: device_invitation; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.device_invitation (
    id integer NOT NULL,
    teacher_id integer NOT NULL,
    code_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.device_invitation OWNER TO postgres;

--
-- Name: device_invitation_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.device_invitation_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.device_invitation_id_seq OWNER TO postgres;

--
-- Name: device_invitation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.device_invitation_id_seq OWNED BY public.device_invitation.id;


--
-- Name: discipline; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.discipline (
    id integer NOT NULL,
    name text NOT NULL,
    teacher_id integer NOT NULL,
    group_id integer NOT NULL
);


ALTER TABLE public.discipline OWNER TO postgres;

--
-- Name: discipline_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.discipline_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.discipline_id_seq OWNER TO postgres;

--
-- Name: discipline_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.discipline_id_seq OWNED BY public.discipline.id;


--
-- Name: status; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.status (
    id integer NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    present boolean NOT NULL
);


ALTER TABLE public.status OWNER TO postgres;

--
-- Name: status_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.status_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.status_id_seq OWNER TO postgres;

--
-- Name: status_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.status_id_seq OWNED BY public.status.id;


--
-- Name: student; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.student (
    id integer NOT NULL,
    name text NOT NULL,
    group_id integer NOT NULL,
    phone text
);


ALTER TABLE public.student OWNER TO postgres;

--
-- Name: study_group; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.study_group (
    id integer CONSTRAINT group_id_not_null NOT NULL,
    name text CONSTRAINT group_name_not_null NOT NULL,
    year integer CONSTRAINT group_year_not_null NOT NULL
);


ALTER TABLE public.study_group OWNER TO postgres;

--
-- Name: study_group_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.study_group_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.study_group_id_seq OWNER TO postgres;

--
-- Name: study_group_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.study_group_id_seq OWNED BY public.study_group.id;


--
-- Name: teacher; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.teacher (
    id integer NOT NULL,
    name text NOT NULL,
    "position" text NOT NULL,
    academic_degree text NOT NULL,
    academic_title text NOT NULL,
    department_id integer,
    superior_id integer,
    phone text,
    office text
);


ALTER TABLE public.teacher OWNER TO postgres;

--
-- Name: teacher_login_key; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.teacher_login_key (
    id integer NOT NULL,
    teacher_id integer NOT NULL,
    key_hash text NOT NULL,
    key_prefix text NOT NULL,
    issued_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    last_used_at timestamp with time zone,
    created_by integer
);


ALTER TABLE public.teacher_login_key OWNER TO postgres;

--
-- Name: teacher_login_key_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.teacher_login_key_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.teacher_login_key_id_seq OWNER TO postgres;

--
-- Name: teacher_login_key_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.teacher_login_key_id_seq OWNED BY public.teacher_login_key.id;


--
-- Name: app_user id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_user ALTER COLUMN id SET DEFAULT nextval('public.app_user_id_seq'::regclass);


--
-- Name: auth_session id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_session ALTER COLUMN id SET DEFAULT nextval('public.auth_session_id_seq'::regclass);


--
-- Name: class id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class ALTER COLUMN id SET DEFAULT nextval('public.class_id_seq'::regclass);


--
-- Name: deanery id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deanery ALTER COLUMN id SET DEFAULT nextval('public.deanery_id_seq'::regclass);


--
-- Name: department id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department ALTER COLUMN id SET DEFAULT nextval('public.department_id_seq'::regclass);


--
-- Name: device_invitation id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device_invitation ALTER COLUMN id SET DEFAULT nextval('public.device_invitation_id_seq'::regclass);


--
-- Name: discipline id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discipline ALTER COLUMN id SET DEFAULT nextval('public.discipline_id_seq'::regclass);


--
-- Name: status id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.status ALTER COLUMN id SET DEFAULT nextval('public.status_id_seq'::regclass);


--
-- Name: study_group id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.study_group ALTER COLUMN id SET DEFAULT nextval('public.study_group_id_seq'::regclass);


--
-- Name: teacher_login_key id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key ALTER COLUMN id SET DEFAULT nextval('public.teacher_login_key_id_seq'::regclass);


--
-- Data for Name: hdb_action_log; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_action_log (id, action_name, input_payload, request_headers, session_variables, response_payload, errors, created_at, response_received_at, status) FROM stdin;
\.


--
-- Data for Name: hdb_cron_event_invocation_logs; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_cron_event_invocation_logs (id, event_id, status, request, response, created_at) FROM stdin;
\.


--
-- Data for Name: hdb_cron_events; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_cron_events (id, trigger_name, scheduled_time, status, tries, created_at, next_retry_at) FROM stdin;
\.


--
-- Data for Name: hdb_metadata; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_metadata (id, metadata, resource_version) FROM stdin;
1	{"sources":[{"configuration":{"connection_info":{"database_url":{"from_env":"HASURA_GRAPHQL_DATABASE_URL"},"isolation_level":"read-committed","pool_settings":{"connection_lifetime":600,"idle_timeout":180,"max_connections":50,"retries":1},"use_prepared_statements":true}},"kind":"postgres","name":"default","tables":[{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"student","using":{"manual_configuration":{"column_mapping":{"id":"id"},"insertion_order":null,"remote_table":{"name":"student","schema":"public"}}}},{"name":"teacher","using":{"manual_configuration":{"column_mapping":{"id":"id"},"insertion_order":null,"remote_table":{"name":"teacher","schema":"public"}}}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"id":{"_eq":"X-Hasura-User-Id"}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"id":{"_eq":"X-Hasura-User-Id"}}},"role":"TEACHER"}],"table":{"name":"app_user","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"configuration":{"column_config":{},"custom_column_names":{},"custom_name":"auth_session","custom_root_fields":{}},"table":{"name":"auth_session","schema":"public"}},{"array_relationships":[{"name":"statuses","using":{"foreign_key_constraint_on":{"column":"class_id","table":{"name":"status","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"discipline","using":{"foreign_key_constraint_on":"discipline_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"discipline":{"group":{"students":{"id":{"_eq":"X-Hasura-User-Id"}}}}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"TEACHER"}],"table":{"name":"class","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"array_relationships":[{"name":"departments","using":{"foreign_key_constraint_on":{"column":"deanery_id","table":{"name":"department","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"}],"table":{"name":"deanery","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"deanery","using":{"foreign_key_constraint_on":"deanery_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"}],"table":{"name":"department","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"teacher","using":{"foreign_key_constraint_on":"id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"id":{"_eq":"X-Hasura-User-Id"}}},"role":"TEACHER"}],"table":{"name":"device","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"teacher","using":{"foreign_key_constraint_on":"teacher_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"}],"table":{"name":"device_invitation","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"array_relationships":[{"name":"classes","using":{"foreign_key_constraint_on":{"column":"discipline_id","table":{"name":"class","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"group","using":{"foreign_key_constraint_on":"group_id"}},{"name":"teacher","using":{"foreign_key_constraint_on":"teacher_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"group":{"students":{"id":{"_eq":"X-Hasura-User-Id"}}}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"TEACHER"}],"table":{"name":"discipline","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"},{"permission":{"check":{"_and":[{"class":{"discipline":{"teacher_id":{"_eq":"X-Hasura-User-Id"}}}},{"student":{"group":{"disciplines":{"teacher_id":{"_eq":"X-Hasura-User-Id"}}}}}]},"columns":"*"},"role":"TEACHER"}],"object_relationships":[{"name":"class","using":{"foreign_key_constraint_on":"class_id"}},{"name":"student","using":{"foreign_key_constraint_on":"student_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"student":{"id":{"_eq":"X-Hasura-User-Id"}}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"TEACHER"}],"table":{"name":"status","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"check":{"class":{"discipline":{"teacher_id":{"_eq":"X-Hasura-User-Id"}}}},"columns":"*","filter":{"class":{"discipline":{"teacher_id":{"_eq":"X-Hasura-User-Id"}}}}},"role":"TEACHER"}]},{"array_relationships":[{"name":"statuses","using":{"foreign_key_constraint_on":{"column":"student_id","table":{"name":"status","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"group","using":{"foreign_key_constraint_on":"group_id"}},{"name":"user","using":{"foreign_key_constraint_on":"id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"id":{"_eq":"X-Hasura-User-Id"}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"TEACHER"}],"table":{"name":"student","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"array_relationships":[{"name":"disciplines","using":{"foreign_key_constraint_on":{"column":"group_id","table":{"name":"discipline","schema":"public"}}}},{"name":"students","using":{"foreign_key_constraint_on":{"column":"group_id","table":{"name":"student","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{"students":{"id":{"_eq":"X-Hasura-User-Id"}}}},"role":"STUDENT"},{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"TEACHER"}],"table":{"name":"study_group","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"array_relationships":[{"name":"disciplines","using":{"foreign_key_constraint_on":{"column":"teacher_id","table":{"name":"discipline","schema":"public"}}}},{"name":"login_keys","using":{"foreign_key_constraint_on":{"column":"teacher_id","table":{"name":"teacher_login_key","schema":"public"}}}}],"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"department","using":{"foreign_key_constraint_on":"department_id"}},{"name":"superior","using":{"foreign_key_constraint_on":"superior_id"}},{"name":"user","using":{"foreign_key_constraint_on":"id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"},{"permission":{"allow_aggregations":true,"columns":["id","name"],"filter":{}},"role":"TEACHER"}],"table":{"name":"teacher","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]},{"delete_permissions":[{"permission":{"filter":{}},"role":"ADMIN"}],"insert_permissions":[{"permission":{"check":{},"columns":"*"},"role":"ADMIN"}],"object_relationships":[{"name":"teacher","using":{"foreign_key_constraint_on":"teacher_id"}}],"select_permissions":[{"permission":{"allow_aggregations":true,"columns":"*","filter":{}},"role":"ADMIN"}],"table":{"name":"teacher_login_key","schema":"public"},"update_permissions":[{"permission":{"check":{},"columns":"*","filter":{}},"role":"ADMIN"}]}]}],"version":3}	144
\.


--
-- Data for Name: hdb_scheduled_event_invocation_logs; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_scheduled_event_invocation_logs (id, event_id, status, request, response, created_at) FROM stdin;
\.


--
-- Data for Name: hdb_scheduled_events; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_scheduled_events (id, webhook_conf, scheduled_time, retry_conf, payload, header_conf, status, tries, created_at, next_retry_at, comment) FROM stdin;
\.


--
-- Data for Name: hdb_schema_notifications; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_schema_notifications (id, notification, resource_version, instance_id, updated_at) FROM stdin;
1	{"metadata":false,"remote_schemas":[],"sources":[],"data_connectors":[]}	144	5cb879af-6c89-497a-ba62-423df647bd98	2026-10-13 14:40:07.404494+00
\.


--
-- Data for Name: hdb_version; Type: TABLE DATA; Schema: hdb_catalog; Owner: postgres
--

COPY hdb_catalog.hdb_version (hasura_uuid, version, upgraded_on, cli_state, console_state, ee_client_id, ee_client_secret) FROM stdin;
4027e36e-5de3-434c-94f4-f621a17e66cb	48	2026-10-13 14:38:46.225863+00	{}	{}	\N	\N
\.


--
-- Data for Name: app_user; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.app_user (id, email, password_hash, role) FROM stdin;
128	ivanov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	TEACHER
129	petrova@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	TEACHER
130	sidorov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	TEACHER
131	kuznetsova@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	TEACHER
132	moroz@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	TEACHER
133	a.abramov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
134	a.belov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
135	v.volkov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
136	d.grigorev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
137	e.danilov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
138	k.efimov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
139	l.zhukov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
140	n.zaytsev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
141	p.ilyushenko@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
142	s.kovalev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
143	y.lebedev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
144	a.masyuk@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
145	v.novikov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
146	d.osipov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
147	i.panov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
148	k.rykov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
149	m.savelev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
150	o.terentev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
151	r.usov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
152	t.frolov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
153	y.khomutov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
154	a.tsvetkov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
155	v.chernov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
156	g.shappo@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
157	i.shcherbak@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
158	l.yakubovich@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
159	m.bogdanov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
160	p.kruchkov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
161	s.litvin@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
162	f.marchuk@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
163	a.nosov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
164	a.pilipchuk@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
165	v.abramov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
166	d.belov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
167	e.volkov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
168	k.grigorev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
169	n.danilov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
170	p.efimov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
171	s.zhukov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
172	y.zaytsev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
173	a.ilyushenko@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
174	v.kovalev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
175	v.lebedev@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
176	d.masyuk@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
177	i.novikov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
178	k.osipov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
179	m.panov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
180	o.rykov@vsu.by	scrypt$16384$8$3$zIR8xz0WscF-_1o4RilsNg$sJ3Qh4DylYatBnJkbfnTTc_0ycFo-B32KBE8IhZR1y0	STUDENT
181	qa-admin@vsu.by	scrypt$16384$8$3$hIU0uT2zvXoIhdCgOEj4CQ$0I4oJ87jtYsFz19mOSZXEIrvLtuOAJcxiyfySce6jrs	ADMIN
127	admin@vsu.by	scrypt$16384$8$3$B8Y3pFxPiaYBsPBB3L_sqw$9wbLtgEIgSiD-TL7klKuxItf9VCwTc3hX3NFrdthA2E	ADMIN
183	ermochenko@vsu.by	scrypt$16384$8$3$PaE_KQI5qxdtj3F1EzrOcA$u6AvmPOj0RIhYTEV4YuZ1X1KcTVeKps93fLoKrBT8-0	TEACHER
184	podoksenov@vsu.by	scrypt$16384$8$3$yaEOASkywNe6aPvpucjk8w$g53imwvw18UKVgNzaZH8GArzK5LYTb593ie40HIeCgs	TEACHER
185	borodich@vsu.by	scrypt$16384$8$3$ITxp5N7NS6beDCILXAHshA$B3_TMrxq-vfntjfGIntlIZ76VU00sm0SXFwVO7R0ulo	TEACHER
\.


--
-- Data for Name: auth_session; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.auth_session (id, user_id, token_hash, user_agent, ip, created_at, expires_at, revoked_at) FROM stdin;
8	181	111f7a961eac788bb174e11eec40e01ca46fe243d4718685046f4a06bf4d1172	curl/8.7.1	::1	2026-10-13 17:05:50.32734+00	2026-11-12 17:05:50.319+00	\N
9	129	583165700d0516189e4de9daffd6983c0d9952cb7e535bb6826d28d3fdc295f2	curl/8.7.1	::1	2026-10-13 17:05:54.304443+00	2026-11-12 17:05:54.295+00	\N
10	129	a04eb01960fa6ba3d323f4cb5c0571ac670e03eba18a55579f2cac12999ae968	curl/8.7.1	::1	2026-10-13 17:05:55.109731+00	2026-11-12 17:05:55.106+00	\N
11	129	10b4c4e24ef111f5b219e227f1437ae24659b525e07eedbb9a168a63d8d3f2fa	curl/8.7.1	::1	2026-10-13 17:06:20.266946+00	2026-11-12 17:06:20.264+00	\N
12	181	cbca7b0737fdbad2ac5276f11563e3370e89339c00af2f37181caa1795ec69a4	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:07:32.868121+00	2026-11-12 17:07:32.857+00	\N
13	127	a06f8d23a90fd15d3dedec970e6828f18683ac6fc981c80a005a445365cd375d	curl/8.7.1	::1	2026-10-13 17:08:53.855964+00	2026-11-12 17:08:53.851+00	\N
14	128	18aa17308360766fd88ad09101a86c979682fd93bb72641b38227bc9dd9f5cc2	curl/8.7.1	::1	2026-10-13 17:08:54.022832+00	2026-11-12 17:08:54.019+00	\N
15	127	d2dc3d474aa86e83d40abc2e8191be38ba739e3f67743ff640fe5e083c6e7768	curl/8.7.1	::1	2026-10-13 17:11:24.295864+00	2026-11-12 17:11:24.277+00	\N
16	128	b7b93ee8fe6263f1344cd047ffbcb58ae862bbf7a154044695a88f646239fad0	curl/8.7.1	::1	2026-10-13 17:11:24.462131+00	2026-11-12 17:11:24.459+00	\N
18	127	8e0d5fa64294d51a921a17d7513be55512303b506fd286074041ebbc8777a6e5	curl/8.7.1	::1	2026-10-13 17:24:18.150856+00	2026-11-12 17:24:18.139+00	\N
19	181	c37775bf2f394bde6690c3bb46c1be9f51415bea846686ba4d6897f6206e4181	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:33:13.149087+00	2026-11-12 17:33:13.144+00	\N
21	127	7d2c33707cd14ec033954c5d5f924bf7182be77b240bef3e1ec20b7ddb6bf04c	curl/8.7.1	::1	2026-10-13 17:34:37.058743+00	2026-11-12 17:34:37.05+00	\N
20	127	9ce29ac25815eccbf1e05b6647c2460ae1ea50d417a7dfd1a9b854136a927416	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:33:22.666909+00	2026-11-12 17:33:22.66+00	2026-10-13 17:34:37.554773+00
22	127	80a26e141f2072dfcf3f908eeb14ff1dc3ed9939a0f3cf49f3fad9a28eb06eb8	Python-urllib/3.14	::1	2026-10-13 17:34:56.603905+00	2026-11-12 17:34:56.596+00	\N
23	127	c5190012ca68a3c6e752ca5c4032b23745b6daea28fe033d6abb912cabbb3656	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:48:32.451999+00	2026-11-12 17:48:32.426+00	2026-10-13 17:54:26.280287+00
31	127	016338844a75bc1e629872ac2080ce9d4d7a91e695d00a015e1e11d28f8c1970	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:00:09.823718+00	2026-11-12 18:00:09.799+00	\N
32	127	544808b9d5888a28576086bb61a5e19a241b5a2e29c13ef5f3b129e74caf9fd9	curl/8.7.1	::1	2026-10-13 18:00:16.288896+00	2026-11-12 18:00:16.285+00	\N
33	127	5e4930a13bf62fa7a1da54eb3f676413defe36a87c006b08fe561c8bd50694b9	curl/8.7.1	::1	2026-10-13 18:00:50.956673+00	2026-11-12 18:00:50.948+00	\N
34	127	18e15ab492779ae6d221709ab7b68fc900ad884e95e4b6e0f6b76585d7ef8aea	curl/8.7.1	::1	2026-10-13 18:00:51.117898+00	2026-11-12 18:00:51.113+00	\N
35	127	dcc8c31255a346ffa79c8e301b985408ac6ffbc65b39d581b7a3d7af08de2108	curl/8.7.1	::1	2026-10-13 18:00:51.268934+00	2026-11-12 18:00:51.264+00	\N
36	127	5ebd80fd3bb19bcd1fe608fb159a71f607836385c1896bc8b3d252fae3ecd042	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:01:25.973242+00	2026-11-12 18:01:25.968+00	\N
37	181	2ceefe2500d9a35e3eccce9fb935f6286dc5a851fe9da92e2632016511699100	curl/8.7.1	::1	2026-10-13 18:02:50.352228+00	2026-11-12 18:02:50.33+00	\N
\.


--
-- Data for Name: class; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.class (id, discipline_id, date, time_start, time_end, room) FROM stdin;
451	32	2026-08-18	13:30:00	15:00:00	3-312
452	38	2026-08-18	13:30:00	15:00:00	2-104
453	32	2026-08-19	08:00:00	09:30:00	5-206
454	35	2026-08-19	08:00:00	09:30:00	3-312
455	36	2026-08-19	08:00:00	09:30:00	5-206
456	38	2026-08-19	08:00:00	09:30:00	5-206
457	41	2026-08-19	08:00:00	09:30:00	2-104
458	31	2026-08-20	10:00:00	11:30:00	5-201
459	33	2026-08-20	10:00:00	11:30:00	5-206
460	36	2026-08-20	10:00:00	11:30:00	2-104
461	37	2026-08-20	10:00:00	11:30:00	5-201
462	39	2026-08-20	10:00:00	11:30:00	1-217
463	33	2026-08-21	13:30:00	15:00:00	5-201
464	39	2026-08-21	13:30:00	15:00:00	2-104
465	31	2026-08-24	08:00:00	09:30:00	5-201
466	34	2026-08-24	08:00:00	09:30:00	1-217
467	35	2026-08-24	08:00:00	09:30:00	5-206
468	37	2026-08-24	08:00:00	09:30:00	5-206
469	40	2026-08-24	08:00:00	09:30:00	1-217
470	41	2026-08-24	08:00:00	09:30:00	5-206
471	34	2026-08-24	15:10:00	16:40:00	5-206
472	40	2026-08-24	15:10:00	16:40:00	1-215
473	32	2026-08-25	13:30:00	15:00:00	5-206
474	38	2026-08-25	13:30:00	15:00:00	5-206
475	32	2026-08-26	08:00:00	09:30:00	5-206
476	35	2026-08-26	08:00:00	09:30:00	1-217
477	36	2026-08-26	08:00:00	09:30:00	5-206
478	38	2026-08-26	08:00:00	09:30:00	1-217
479	41	2026-08-26	08:00:00	09:30:00	5-206
480	31	2026-08-27	10:00:00	11:30:00	5-206
481	33	2026-08-27	10:00:00	11:30:00	2-104
482	36	2026-08-27	10:00:00	11:30:00	3-312
483	37	2026-08-27	10:00:00	11:30:00	5-201
484	39	2026-08-27	10:00:00	11:30:00	5-201
485	33	2026-08-28	13:30:00	15:00:00	3-312
486	39	2026-08-28	13:30:00	15:00:00	5-201
487	31	2026-08-31	08:00:00	09:30:00	3-312
488	34	2026-08-31	08:00:00	09:30:00	5-206
489	35	2026-08-31	08:00:00	09:30:00	1-215
490	37	2026-08-31	08:00:00	09:30:00	5-201
491	40	2026-08-31	08:00:00	09:30:00	2-104
492	41	2026-08-31	08:00:00	09:30:00	2-104
493	34	2026-08-31	15:10:00	16:40:00	1-215
494	40	2026-08-31	15:10:00	16:40:00	5-201
495	32	2026-09-01	13:30:00	15:00:00	1-217
496	38	2026-09-01	13:30:00	15:00:00	1-217
497	32	2026-09-02	08:00:00	09:30:00	5-201
498	35	2026-09-02	08:00:00	09:30:00	2-104
499	36	2026-09-02	08:00:00	09:30:00	1-215
500	38	2026-09-02	08:00:00	09:30:00	1-217
501	41	2026-09-02	08:00:00	09:30:00	1-215
502	31	2026-09-03	10:00:00	11:30:00	5-201
503	33	2026-09-03	10:00:00	11:30:00	3-312
504	36	2026-09-03	10:00:00	11:30:00	1-217
505	37	2026-09-03	10:00:00	11:30:00	2-104
506	39	2026-09-03	10:00:00	11:30:00	5-201
507	33	2026-09-04	13:30:00	15:00:00	3-312
508	39	2026-09-04	13:30:00	15:00:00	1-215
509	31	2026-09-07	08:00:00	09:30:00	1-217
510	34	2026-09-07	08:00:00	09:30:00	3-312
511	35	2026-09-07	08:00:00	09:30:00	1-217
512	37	2026-09-07	08:00:00	09:30:00	3-312
513	40	2026-09-07	08:00:00	09:30:00	2-104
514	41	2026-09-07	08:00:00	09:30:00	1-217
515	34	2026-09-07	15:10:00	16:40:00	3-312
516	40	2026-09-07	15:10:00	16:40:00	5-201
517	32	2026-09-08	13:30:00	15:00:00	1-215
518	38	2026-09-08	13:30:00	15:00:00	5-201
519	32	2026-09-09	08:00:00	09:30:00	5-201
520	35	2026-09-09	08:00:00	09:30:00	1-217
521	36	2026-09-09	08:00:00	09:30:00	5-206
522	38	2026-09-09	08:00:00	09:30:00	2-104
523	41	2026-09-09	08:00:00	09:30:00	1-215
524	31	2026-09-10	10:00:00	11:30:00	1-215
525	33	2026-09-10	10:00:00	11:30:00	3-312
526	36	2026-09-10	10:00:00	11:30:00	5-206
527	37	2026-09-10	10:00:00	11:30:00	3-312
528	39	2026-09-10	10:00:00	11:30:00	2-104
529	33	2026-09-11	13:30:00	15:00:00	3-312
530	39	2026-09-11	13:30:00	15:00:00	2-104
531	31	2026-09-14	08:00:00	09:30:00	5-201
532	34	2026-09-14	08:00:00	09:30:00	1-217
533	35	2026-09-14	08:00:00	09:30:00	2-104
534	37	2026-09-14	08:00:00	09:30:00	1-215
535	40	2026-09-14	08:00:00	09:30:00	5-201
536	41	2026-09-14	08:00:00	09:30:00	5-206
537	34	2026-09-14	15:10:00	16:40:00	5-201
538	40	2026-09-14	15:10:00	16:40:00	2-104
539	32	2026-09-15	13:30:00	15:00:00	1-217
540	38	2026-09-15	13:30:00	15:00:00	2-104
541	32	2026-09-16	08:00:00	09:30:00	1-215
542	35	2026-09-16	08:00:00	09:30:00	1-217
543	36	2026-09-16	08:00:00	09:30:00	3-312
544	38	2026-09-16	08:00:00	09:30:00	2-104
545	41	2026-09-16	08:00:00	09:30:00	3-312
546	31	2026-09-17	10:00:00	11:30:00	5-206
547	33	2026-09-17	10:00:00	11:30:00	5-206
548	36	2026-09-17	10:00:00	11:30:00	1-215
549	37	2026-09-17	10:00:00	11:30:00	3-312
550	39	2026-09-17	10:00:00	11:30:00	1-217
551	33	2026-09-18	13:30:00	15:00:00	3-312
552	39	2026-09-18	13:30:00	15:00:00	3-312
553	31	2026-09-21	08:00:00	09:30:00	5-206
554	34	2026-09-21	08:00:00	09:30:00	1-215
555	35	2026-09-21	08:00:00	09:30:00	1-217
556	37	2026-09-21	08:00:00	09:30:00	3-312
557	40	2026-09-21	08:00:00	09:30:00	1-217
558	41	2026-09-21	08:00:00	09:30:00	5-206
559	34	2026-09-21	15:10:00	16:40:00	3-312
560	40	2026-09-21	15:10:00	16:40:00	5-201
561	32	2026-09-22	13:30:00	15:00:00	5-206
562	38	2026-09-22	13:30:00	15:00:00	5-201
563	32	2026-09-23	08:00:00	09:30:00	1-217
564	35	2026-09-23	08:00:00	09:30:00	1-215
565	36	2026-09-23	08:00:00	09:30:00	1-217
566	38	2026-09-23	08:00:00	09:30:00	5-201
567	41	2026-09-23	08:00:00	09:30:00	1-215
568	31	2026-09-24	10:00:00	11:30:00	1-217
569	33	2026-09-24	10:00:00	11:30:00	2-104
570	36	2026-09-24	10:00:00	11:30:00	5-206
571	37	2026-09-24	10:00:00	11:30:00	3-312
572	39	2026-09-24	10:00:00	11:30:00	1-217
573	33	2026-09-25	13:30:00	15:00:00	3-312
574	39	2026-09-25	13:30:00	15:00:00	3-312
575	31	2026-09-28	08:00:00	09:30:00	2-104
576	34	2026-09-28	08:00:00	09:30:00	5-201
577	35	2026-09-28	08:00:00	09:30:00	5-201
578	37	2026-09-28	08:00:00	09:30:00	5-206
579	40	2026-09-28	08:00:00	09:30:00	5-206
580	41	2026-09-28	08:00:00	09:30:00	5-201
581	34	2026-09-28	15:10:00	16:40:00	1-217
582	40	2026-09-28	15:10:00	16:40:00	5-206
583	32	2026-09-29	13:30:00	15:00:00	5-206
584	38	2026-09-29	13:30:00	15:00:00	5-201
585	32	2026-09-30	08:00:00	09:30:00	5-201
586	35	2026-09-30	08:00:00	09:30:00	5-206
587	36	2026-09-30	08:00:00	09:30:00	5-201
588	38	2026-09-30	08:00:00	09:30:00	2-104
589	41	2026-09-30	08:00:00	09:30:00	5-201
590	31	2026-10-01	10:00:00	11:30:00	5-201
591	33	2026-10-01	10:00:00	11:30:00	5-206
592	36	2026-10-01	10:00:00	11:30:00	5-201
593	37	2026-10-01	10:00:00	11:30:00	1-215
594	39	2026-10-01	10:00:00	11:30:00	1-217
595	33	2026-10-02	13:30:00	15:00:00	1-217
596	39	2026-10-02	13:30:00	15:00:00	2-104
597	31	2026-10-05	08:00:00	09:30:00	3-312
598	34	2026-10-05	08:00:00	09:30:00	5-206
599	35	2026-10-05	08:00:00	09:30:00	3-312
600	37	2026-10-05	08:00:00	09:30:00	5-201
601	40	2026-10-05	08:00:00	09:30:00	2-104
602	41	2026-10-05	08:00:00	09:30:00	1-215
603	34	2026-10-05	15:10:00	16:40:00	5-201
604	40	2026-10-05	15:10:00	16:40:00	1-217
605	32	2026-10-06	13:30:00	15:00:00	1-217
606	38	2026-10-06	13:30:00	15:00:00	5-206
607	32	2026-10-07	08:00:00	09:30:00	1-217
608	35	2026-10-07	08:00:00	09:30:00	3-312
609	36	2026-10-07	08:00:00	09:30:00	3-312
610	38	2026-10-07	08:00:00	09:30:00	5-206
611	41	2026-10-07	08:00:00	09:30:00	5-206
612	31	2026-10-08	10:00:00	11:30:00	1-215
613	33	2026-10-08	10:00:00	11:30:00	5-206
614	36	2026-10-08	10:00:00	11:30:00	5-206
615	37	2026-10-08	10:00:00	11:30:00	5-206
616	39	2026-10-08	10:00:00	11:30:00	5-206
617	33	2026-10-09	13:30:00	15:00:00	5-206
618	39	2026-10-09	13:30:00	15:00:00	5-201
619	31	2026-10-12	08:00:00	09:30:00	1-215
620	34	2026-10-12	08:00:00	09:30:00	1-215
621	35	2026-10-12	08:00:00	09:30:00	5-206
622	37	2026-10-12	08:00:00	09:30:00	2-104
623	40	2026-10-12	08:00:00	09:30:00	2-104
624	41	2026-10-12	08:00:00	09:30:00	3-312
625	34	2026-10-12	15:10:00	16:40:00	1-215
626	40	2026-10-12	15:10:00	16:40:00	1-215
657	33	2026-10-22	10:00:00	11:30:00	5-201
658	36	2026-10-22	10:00:00	11:30:00	5-201
659	37	2026-10-22	10:00:00	11:30:00	2-104
660	39	2026-10-22	10:00:00	11:30:00	1-215
661	33	2026-10-23	13:30:00	15:00:00	1-215
662	39	2026-10-23	13:30:00	15:00:00	1-217
663	31	2026-10-26	08:00:00	09:30:00	5-201
664	34	2026-10-26	08:00:00	09:30:00	3-312
665	35	2026-10-26	08:00:00	09:30:00	5-201
666	37	2026-10-26	08:00:00	09:30:00	5-206
667	40	2026-10-26	08:00:00	09:30:00	5-206
668	41	2026-10-26	08:00:00	09:30:00	1-215
669	34	2026-10-26	15:10:00	16:40:00	1-215
670	40	2026-10-26	15:10:00	16:40:00	5-201
671	32	2026-10-27	13:30:00	15:00:00	5-201
672	38	2026-10-27	13:30:00	15:00:00	1-217
673	42	2026-09-01	08:00:00	09:25:00	618
674	43	2026-09-01	08:00:00	09:25:00	703
675	44	2026-09-01	08:00:00	09:25:00	521
676	45	2026-09-01	08:00:00	09:25:00	521
677	46	2026-09-01	09:35:00	11:00:00	141
678	47	2026-09-01	09:35:00	11:00:00	141
679	48	2026-09-01	09:35:00	11:00:00	141
680	49	2026-09-01	09:35:00	11:00:00	501
681	50	2026-09-01	13:05:00	14:30:00	629
682	51	2026-09-01	14:40:00	16:05:00	144
683	52	2026-09-02	08:00:00	09:25:00	528
684	53	2026-09-02	08:00:00	09:25:00	617
685	54	2026-09-02	09:35:00	11:00:00	528
686	55	2026-09-02	09:35:00	11:00:00	530
687	56	2026-09-02	13:05:00	14:30:00	119
688	57	2026-09-02	13:05:00	14:30:00	134
689	58	2026-09-02	13:05:00	14:30:00	303
690	56	2026-09-02	14:40:00	16:05:00	526
691	59	2026-09-02	14:40:00	16:05:00	501
692	51	2026-09-02	16:35:00	18:00:00	531
693	60	2026-09-03	08:00:00	09:25:00	119
694	54	2026-09-03	08:00:00	09:25:00	528
695	61	2026-09-03	08:00:00	09:25:00	119
696	62	2026-09-03	08:00:00	09:25:00	124
697	63	2026-09-03	09:35:00	11:00:00	138
698	64	2026-09-03	09:35:00	11:00:00	501
699	44	2026-09-03	09:35:00	11:00:00	521
700	45	2026-09-03	09:35:00	11:00:00	521
701	58	2026-09-03	11:30:00	12:55:00	415
702	57	2026-09-03	13:05:00	14:30:00	521
703	58	2026-09-03	13:05:00	14:30:00	418
704	65	2026-09-03	14:40:00	16:05:00	517
705	66	2026-09-04	08:00:00	09:25:00	530
706	67	2026-09-04	08:00:00	09:25:00	530
707	57	2026-09-04	08:00:00	09:25:00	517
708	68	2026-09-04	09:35:00	11:00:00	526
709	69	2026-09-04	09:35:00	11:00:00	526
710	70	2026-09-04	09:35:00	11:00:00	526
711	49	2026-09-04	09:35:00	11:00:00	415
712	52	2026-09-04	11:30:00	12:55:00	528
713	50	2026-09-04	13:05:00	14:30:00	614
714	59	2026-09-04	14:40:00	16:05:00	144
715	42	2026-09-01	08:00:00	09:25:00	618
716	43	2026-09-01	08:00:00	09:25:00	703
717	44	2026-09-01	08:00:00	09:25:00	521
718	45	2026-09-01	08:00:00	09:25:00	521
719	46	2026-09-01	09:35:00	11:00:00	141
720	47	2026-09-01	09:35:00	11:00:00	141
721	48	2026-09-01	09:35:00	11:00:00	141
722	49	2026-09-01	09:35:00	11:00:00	501
723	50	2026-09-01	13:05:00	14:30:00	629
724	51	2026-09-01	14:40:00	16:05:00	144
725	52	2026-09-02	08:00:00	09:25:00	528
726	53	2026-09-02	08:00:00	09:25:00	617
727	54	2026-09-02	09:35:00	11:00:00	528
728	55	2026-09-02	09:35:00	11:00:00	530
729	56	2026-09-02	13:05:00	14:30:00	119
730	57	2026-09-02	13:05:00	14:30:00	134
731	58	2026-09-02	13:05:00	14:30:00	303
732	56	2026-09-02	14:40:00	16:05:00	526
733	59	2026-09-02	14:40:00	16:05:00	501
734	51	2026-09-02	16:35:00	18:00:00	531
735	60	2026-09-03	08:00:00	09:25:00	119
736	54	2026-09-03	08:00:00	09:25:00	528
737	61	2026-09-03	08:00:00	09:25:00	119
738	62	2026-09-03	08:00:00	09:25:00	124
739	63	2026-09-03	09:35:00	11:00:00	138
740	64	2026-09-03	09:35:00	11:00:00	501
741	44	2026-09-03	09:35:00	11:00:00	521
742	45	2026-09-03	09:35:00	11:00:00	521
743	58	2026-09-03	11:30:00	12:55:00	415
744	57	2026-09-03	13:05:00	14:30:00	521
745	58	2026-09-03	13:05:00	14:30:00	418
746	65	2026-09-03	14:40:00	16:05:00	517
747	66	2026-09-04	08:00:00	09:25:00	530
748	67	2026-09-04	08:00:00	09:25:00	530
749	57	2026-09-04	08:00:00	09:25:00	517
750	68	2026-09-04	09:35:00	11:00:00	526
751	69	2026-09-04	09:35:00	11:00:00	526
752	70	2026-09-04	09:35:00	11:00:00	526
753	49	2026-09-04	09:35:00	11:00:00	415
754	52	2026-09-04	11:30:00	12:55:00	528
755	50	2026-09-04	13:05:00	14:30:00	614
756	59	2026-09-04	14:40:00	16:05:00	144
627	32	2026-10-13	13:30:00	15:00:00	1-217
628	38	2026-10-13	13:30:00	15:00:00	5-206
629	32	2026-10-14	08:00:00	09:30:00	1-217
630	35	2026-10-14	08:00:00	09:30:00	1-215
631	36	2026-10-14	08:00:00	09:30:00	1-215
632	38	2026-10-14	08:00:00	09:30:00	5-206
633	41	2026-10-14	08:00:00	09:30:00	5-201
634	31	2026-10-15	10:00:00	11:30:00	1-215
635	33	2026-10-15	10:00:00	11:30:00	3-312
636	36	2026-10-15	10:00:00	11:30:00	5-201
637	37	2026-10-15	10:00:00	11:30:00	5-206
638	39	2026-10-15	10:00:00	11:30:00	1-215
639	33	2026-10-16	13:30:00	15:00:00	2-104
640	39	2026-10-16	13:30:00	15:00:00	3-312
641	31	2026-10-19	08:00:00	09:30:00	3-312
642	34	2026-10-19	08:00:00	09:30:00	5-206
643	35	2026-10-19	08:00:00	09:30:00	1-217
644	37	2026-10-19	08:00:00	09:30:00	2-104
645	40	2026-10-19	08:00:00	09:30:00	3-312
646	41	2026-10-19	08:00:00	09:30:00	5-206
647	34	2026-10-19	15:10:00	16:40:00	3-312
648	40	2026-10-19	15:10:00	16:40:00	3-312
649	32	2026-10-20	13:30:00	15:00:00	5-201
650	38	2026-10-20	13:30:00	15:00:00	2-104
651	32	2026-10-21	08:00:00	09:30:00	3-312
652	35	2026-10-21	08:00:00	09:30:00	2-104
653	36	2026-10-21	08:00:00	09:30:00	5-201
654	38	2026-10-21	08:00:00	09:30:00	5-201
655	41	2026-10-21	08:00:00	09:30:00	1-217
656	31	2026-10-22	10:00:00	11:30:00	1-217
\.


--
-- Data for Name: deanery; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.deanery (id, name, room, phone) FROM stdin;
10	Деканат информационных технологий	1-215	+375 212 44 51 02
11	Деканат экономики и управления	4-101	+375 212 44 51 04
\.


--
-- Data for Name: department; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.department (id, name, deanery_id) FROM stdin;
12	Кафедра информационных технологий	10
13	Кафедра вычислительной техники и сетей	10
14	Кафедра экономики предприятия	11
\.


--
-- Data for Name: device; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.device (id, device_uid, open_key) FROM stdin;
129	test-uid-verify	00
\.


--
-- Data for Name: device_invitation; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.device_invitation (id, teacher_id, code_hash, expires_at, used_at, created_at) FROM stdin;
\.


--
-- Data for Name: discipline; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.discipline (id, name, teacher_id, group_id) FROM stdin;
31	Математика	128	27
32	Математика	128	29
33	Программирование	129	27
34	Программирование	129	28
35	Базы данных	128	28
36	Вычислительные сети	130	28
37	Вычислительные сети	130	30
38	Архитектура компьютера	132	30
39	Микроконтроллерные системы	130	27
40	Экономика предприятия	131	29
41	Бухгалтерский учёт	131	29
42	Методы изображения фигур	184	31
43	Программирование сетевых приложений	183	32
44	Теория вероятностей и математическая статистика	185	33
45	Теория вероятностей и математическая статистика	185	34
46	Теория вероятностей и математическая статистика	185	35
47	Теория вероятностей и математическая статистика	185	36
48	Теория вероятностей и математическая статистика	185	37
49	Объектно-ориентированные технологии программирования и стандарты проектирования	183	38
50	Сервис-ориентированная архитектура	183	39
51	Технологии Java	183	40
52	Аналитическая геометрия	184	41
53	Современные технологии серверной разработки	183	32
54	Математический анализ	185	41
55	Методы решения задач на построение	184	33
56	Дифференциальные уравнения	184	31
57	Числовые и функциональные ряды	185	42
58	Современные программные платформы	183	43
59	Автоматизация тестирования	183	40
60	Основы алгоритмизации и программирования	183	44
61	Основы алгоритмизации и программирования	183	45
62	Дифференциальные уравнения	184	42
63	Аналитическая геометрия	184	46
64	Средства и технологии анализа и разработки информационных систем	183	32
65	Дифференциальные уравнения	184	47
66	Аналитическая геометрия	184	48
67	Аналитическая геометрия	184	49
68	Геометрические построения фигур и преобразования плоскости	184	50
69	Геометрические построения фигур и преобразования плоскости	184	51
70	Геометрические построения фигур и преобразования плоскости	184	52
\.


--
-- Data for Name: status; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.status (id, student_id, class_id, present) FROM stdin;
3902	165	671	t
1960	165	451	t
1952	157	451	t
1953	158	451	t
1954	159	451	t
1955	160	451	t
1956	161	451	t
1957	162	451	t
1958	163	451	t
1959	164	451	t
1961	167	451	t
1962	168	451	t
1963	169	452	t
1964	170	452	t
1965	171	452	f
1966	172	452	t
1967	173	452	t
1968	175	452	t
1969	176	452	t
1970	177	452	t
1971	178	452	t
1972	179	452	t
1973	180	452	t
1974	157	453	t
1975	158	453	f
1976	159	453	t
1977	160	453	t
1978	161	453	t
1979	162	453	t
1980	163	453	f
1981	164	453	t
1982	166	453	t
1983	168	453	t
1984	146	454	t
1985	147	454	t
1986	149	454	t
1987	150	454	t
1988	151	454	t
1989	152	454	t
1990	153	454	t
1991	154	454	t
1992	155	454	t
1993	145	455	t
1994	146	455	f
1995	148	455	t
1996	149	455	t
1997	150	455	t
1998	151	455	t
1999	152	455	t
2000	153	455	t
2001	154	455	t
2002	155	455	t
2003	156	455	t
2004	169	456	t
2005	171	456	f
2006	172	456	f
2007	173	456	t
2008	174	456	t
2009	175	456	t
2010	176	456	t
2011	178	456	t
2012	179	456	t
2013	180	456	t
2014	157	457	t
2015	158	457	t
2016	159	457	t
2017	160	457	t
2018	161	457	t
2019	162	457	t
2020	163	457	t
2021	164	457	t
2022	165	457	t
2023	166	457	t
2024	167	457	f
2025	168	457	t
2026	133	458	t
2027	134	458	t
2028	135	458	t
2029	136	458	t
2030	137	458	t
2031	138	458	f
2032	139	458	t
2033	141	458	t
2034	142	458	t
2035	143	458	t
2036	144	458	t
2037	133	459	f
2038	134	459	t
2039	135	459	t
2040	136	459	t
2041	137	459	t
2042	139	459	t
2043	140	459	t
2044	141	459	t
2045	142	459	t
2046	143	459	t
2047	145	460	t
2048	146	460	t
2049	147	460	t
2050	148	460	t
2051	149	460	t
2052	150	460	t
2053	151	460	t
2054	152	460	t
2055	153	460	t
2056	155	460	t
2057	156	460	t
2058	169	461	t
2059	170	461	t
2060	171	461	t
2061	172	461	f
2062	173	461	t
2063	174	461	t
2064	175	461	f
2065	176	461	t
2066	177	461	t
2067	178	461	t
2068	179	461	t
2069	180	461	t
2070	133	462	t
2071	134	462	t
2072	135	462	t
2073	136	462	t
2074	137	462	t
2075	138	462	t
2076	139	462	t
2077	141	462	t
2078	142	462	t
2079	143	462	t
2080	144	462	t
2081	133	463	t
2082	134	463	t
2083	135	463	t
2084	136	463	t
2085	137	463	t
2086	138	463	t
2087	139	463	t
2088	140	463	t
2089	141	463	t
2090	142	463	t
2091	143	463	t
2092	144	463	t
2093	133	464	t
2094	134	464	t
2095	135	464	t
2096	136	464	t
2097	137	464	t
2098	138	464	t
2099	139	464	t
2100	140	464	t
2101	141	464	t
2102	142	464	t
2103	143	464	t
2104	144	464	t
2105	133	465	t
2106	134	465	f
2107	135	465	t
2108	136	465	t
2109	137	465	t
2110	139	465	t
2111	140	465	t
2112	141	465	t
2113	142	465	t
2114	143	465	t
2115	144	465	t
2116	145	466	t
2117	146	466	t
2118	147	466	t
2119	148	466	t
2120	149	466	t
2121	150	466	t
2122	151	466	t
2123	153	466	t
2124	154	466	t
2125	155	466	t
2126	145	467	t
2127	146	467	t
2128	148	467	t
2129	151	467	f
2130	152	467	t
2131	153	467	t
2132	154	467	t
2133	155	467	t
2134	156	467	t
2135	169	468	t
2136	170	468	t
2137	171	468	t
2138	172	468	t
2139	176	468	f
2140	177	468	t
2141	178	468	t
2142	179	468	t
2143	180	468	t
2144	157	469	t
2145	158	469	t
2146	159	469	t
2147	160	469	t
2148	161	469	t
2149	162	469	t
2150	163	469	t
2151	164	469	t
2152	165	469	t
2153	166	469	t
2154	167	469	t
2155	168	469	f
2156	158	470	t
2157	159	470	t
2158	160	470	t
2159	162	470	t
2160	163	470	t
2161	164	470	t
2162	165	470	t
2163	166	470	f
2164	167	470	t
2165	168	470	t
2166	145	471	t
2167	146	471	t
2168	147	471	t
2169	148	471	t
2170	149	471	f
2171	150	471	t
2172	151	471	t
2173	152	471	f
2174	153	471	t
2175	154	471	t
2176	155	471	t
2177	156	471	t
2178	157	472	t
2179	158	472	t
2180	159	472	t
2181	160	472	t
2182	161	472	t
2183	162	472	f
2184	163	472	t
2185	164	472	t
2186	165	472	t
2187	166	472	t
2188	167	472	t
2189	168	472	t
2190	158	473	f
2191	159	473	f
2192	160	473	t
2193	161	473	t
2194	162	473	t
2195	163	473	f
2196	164	473	f
2197	165	473	t
2198	166	473	t
2199	167	473	t
2200	168	473	t
2201	169	474	t
2202	170	474	f
2203	172	474	t
2204	173	474	t
2205	174	474	t
2206	175	474	t
2207	176	474	t
2208	177	474	t
2209	178	474	f
2210	179	474	t
2211	180	474	t
2212	157	475	t
2213	158	475	t
2214	159	475	t
2215	160	475	t
2216	161	475	t
2217	162	475	t
2218	163	475	t
2219	164	475	f
2220	165	475	t
2221	166	475	t
2222	167	475	t
2223	168	475	t
2224	145	476	t
2225	146	476	t
2226	147	476	t
2227	148	476	t
2228	149	476	t
2229	150	476	t
2230	151	476	t
2231	152	476	t
2232	153	476	t
2233	155	476	t
2234	156	476	t
2235	145	477	t
2236	146	477	t
2237	147	477	t
2238	148	477	t
2239	149	477	f
2240	150	477	t
2241	151	477	t
2242	152	477	f
2243	153	477	t
2244	154	477	t
2245	155	477	t
2246	156	477	t
2247	169	478	t
2248	170	478	t
2249	171	478	f
2250	172	478	t
2251	173	478	t
2252	174	478	t
2253	175	478	t
2254	176	478	t
2255	177	478	t
2256	178	478	f
2257	179	478	f
2258	157	479	t
2259	158	479	t
2260	159	479	t
2261	160	479	t
2262	161	479	t
2263	162	479	f
2264	163	479	t
2265	164	479	t
2266	165	479	t
2267	166	479	t
2268	167	479	t
2269	133	480	t
2270	134	480	t
2271	135	480	t
2272	136	480	t
2273	137	480	t
2274	138	480	t
2275	139	480	t
2276	140	480	t
2277	141	480	t
2278	142	480	t
2279	143	480	t
2280	144	480	t
2281	133	481	t
2282	134	481	t
2283	135	481	t
2284	136	481	t
2285	137	481	t
2286	138	481	t
2287	139	481	t
2288	140	481	t
2289	141	481	t
2290	142	481	t
2291	143	481	t
2292	144	481	t
2293	145	482	t
2294	146	482	t
2295	147	482	t
2296	148	482	t
2297	149	482	t
2298	151	482	t
2299	152	482	t
2300	153	482	t
2301	154	482	t
2302	155	482	t
2303	156	482	t
2304	171	483	f
2305	172	483	t
2306	173	483	t
2307	174	483	t
2308	175	483	t
2309	176	483	t
2310	178	483	t
2311	133	484	t
2312	134	484	t
2313	135	484	t
2314	136	484	t
2315	137	484	t
2316	138	484	t
2317	139	484	t
2318	140	484	t
2319	141	484	t
2320	142	484	t
2321	143	484	t
2322	144	484	t
2323	133	485	t
2324	134	485	t
2325	135	485	t
2326	136	485	t
2327	138	485	t
2328	139	485	t
2329	140	485	t
2330	141	485	t
2331	142	485	t
2332	143	485	t
2333	144	485	t
2334	133	486	t
2335	134	486	t
2336	135	486	t
2337	136	486	f
2338	137	486	f
2339	138	486	t
2340	139	486	t
2341	140	486	t
2342	141	486	t
2343	142	486	t
2344	143	486	t
2345	144	486	f
2346	133	487	t
2347	134	487	t
2348	136	487	t
2349	137	487	t
2350	138	487	t
2351	139	487	t
2352	140	487	t
2353	141	487	t
2354	143	487	t
2355	144	487	t
2356	145	488	t
2357	146	488	t
2358	147	488	t
2359	149	488	f
2360	150	488	t
2361	151	488	t
2362	152	488	t
2363	153	488	t
2364	156	488	t
2365	145	489	t
2366	146	489	t
2367	147	489	t
2368	148	489	t
2369	149	489	t
2370	150	489	t
2371	151	489	t
2372	152	489	t
2373	153	489	t
2374	154	489	t
2375	155	489	f
2376	156	489	t
2377	169	490	t
2378	170	490	f
2379	171	490	t
2380	172	490	t
2381	173	490	t
2382	174	490	t
2383	175	490	t
2384	176	490	t
2385	177	490	t
2386	178	490	t
2387	179	490	f
2388	180	490	f
2389	157	491	t
2390	158	491	t
2391	159	491	t
2392	160	491	t
2393	161	491	t
2394	162	491	f
2395	163	491	t
2396	164	491	t
2397	166	491	t
2398	167	491	t
2399	168	491	t
2400	157	492	t
2401	158	492	t
2402	159	492	t
2403	160	492	t
2404	161	492	t
2405	162	492	t
2406	163	492	t
2407	164	492	t
2408	165	492	t
2409	166	492	t
2410	167	492	f
2411	168	492	t
2412	145	493	t
2413	146	493	t
2414	147	493	t
2415	148	493	t
2416	149	493	t
2417	150	493	f
2418	151	493	t
2419	152	493	t
2420	153	493	t
2421	154	493	t
2422	155	493	f
2423	157	494	t
2424	159	494	t
2425	160	494	t
2426	161	494	f
2427	162	494	f
2428	163	494	t
2429	164	494	t
2430	165	494	t
2431	166	494	t
2432	167	494	t
2433	168	494	t
2434	157	495	t
2435	158	495	t
2436	159	495	t
2437	160	495	t
2438	161	495	t
2439	163	495	t
2440	164	495	t
2441	165	495	t
2442	166	495	f
2443	167	495	t
2444	168	495	t
2445	169	496	t
2446	170	496	t
2447	172	496	f
2448	173	496	t
2449	174	496	t
2450	175	496	t
2451	176	496	t
2452	178	496	t
2453	179	496	t
2454	180	496	f
2455	157	497	t
2456	158	497	t
2457	159	497	t
2458	160	497	t
2459	161	497	f
2460	162	497	t
2461	163	497	t
2462	164	497	t
2463	165	497	t
2464	166	497	t
2465	167	497	t
2466	168	497	t
2467	145	498	t
2468	146	498	t
2469	148	498	t
2470	149	498	t
2471	150	498	t
2472	151	498	t
2473	152	498	t
2474	153	498	t
2475	154	498	t
2476	155	498	f
2477	156	498	t
2478	145	499	t
2479	147	499	t
2480	150	499	t
2481	151	499	t
2482	152	499	t
2483	153	499	t
2484	154	499	t
2485	155	499	t
2486	169	500	t
2487	170	500	t
2488	171	500	f
2489	172	500	t
2490	173	500	t
2491	175	500	t
2492	176	500	t
2493	178	500	t
2494	179	500	t
2495	180	500	t
2496	158	501	t
2497	159	501	t
2498	160	501	t
2499	161	501	t
2500	162	501	t
2501	163	501	t
2502	164	501	t
2503	165	501	f
2504	166	501	t
2505	167	501	t
2506	168	501	t
2507	133	502	t
2508	134	502	t
2509	135	502	f
2510	136	502	t
2511	137	502	t
2512	138	502	t
2513	139	502	t
2514	140	502	t
2515	141	502	t
2516	142	502	t
2517	143	502	t
2518	144	502	t
2519	133	503	t
2520	134	503	t
2521	135	503	t
2522	136	503	t
2523	137	503	t
2524	138	503	t
2525	139	503	f
2526	140	503	t
2527	141	503	t
2528	142	503	t
2529	143	503	t
2530	144	503	f
2531	145	504	t
2532	146	504	t
2533	147	504	t
2534	148	504	t
2535	149	504	t
2536	151	504	t
2537	152	504	t
2538	153	504	t
2539	154	504	t
2540	155	504	t
2541	156	504	t
2542	169	505	t
2543	170	505	t
2544	171	505	t
2545	172	505	t
2546	173	505	t
2547	174	505	t
2548	175	505	t
2549	177	505	f
2550	178	505	t
2551	179	505	t
2552	180	505	t
2553	133	506	t
2554	134	506	t
2555	135	506	t
2556	136	506	t
2557	137	506	t
2558	138	506	t
2559	139	506	t
2560	140	506	t
2561	141	506	t
2562	142	506	t
2563	143	506	t
2564	144	506	t
2565	133	507	t
2566	134	507	t
2567	135	507	t
2568	136	507	t
2569	137	507	t
2570	138	507	t
2571	139	507	t
2572	140	507	t
2573	141	507	t
2574	142	507	t
2575	143	507	t
2576	144	507	f
2577	133	508	t
2578	134	508	t
2579	135	508	t
2580	136	508	t
2581	137	508	t
2582	138	508	t
2583	139	508	t
2584	140	508	t
2585	141	508	t
2586	142	508	t
2587	144	508	t
2588	133	509	f
2589	134	509	t
2590	136	509	f
2591	137	509	t
2592	138	509	t
2593	139	509	f
2594	141	509	t
2595	142	509	t
2596	143	509	t
2597	144	509	t
2598	146	510	t
2599	147	510	t
2600	148	510	t
2601	149	510	t
2602	150	510	t
2603	151	510	t
2604	152	510	t
2605	154	510	t
2606	155	510	t
2607	156	510	t
2608	145	511	t
2609	146	511	t
2610	147	511	t
2611	148	511	t
2612	149	511	t
2613	150	511	f
2614	151	511	t
2615	152	511	f
2616	153	511	t
2617	154	511	f
2618	155	511	t
2619	156	511	t
2620	169	512	t
2621	171	512	t
2622	173	512	t
2623	174	512	t
2624	175	512	t
2625	176	512	t
2626	177	512	f
2627	178	512	t
2628	179	512	t
2629	157	513	t
2630	158	513	t
2631	159	513	t
2632	160	513	t
2633	161	513	t
2634	162	513	t
2635	163	513	t
2636	164	513	f
2637	165	513	t
2638	166	513	t
2639	167	513	t
2640	168	513	t
2641	157	514	f
2642	158	514	t
2643	159	514	t
2644	160	514	t
2645	161	514	t
2646	162	514	t
2647	163	514	t
2648	164	514	t
2649	165	514	t
2650	167	514	t
2651	168	514	t
2652	145	515	t
2653	146	515	t
2654	147	515	t
2655	148	515	t
2656	149	515	t
2657	150	515	t
2658	152	515	t
2659	153	515	t
2660	154	515	t
2661	155	515	t
2662	156	515	t
2663	157	516	t
2664	158	516	f
2665	159	516	t
2666	160	516	t
2667	161	516	t
2668	162	516	t
2669	163	516	t
2670	164	516	t
2671	166	516	t
2672	167	516	f
2673	168	516	t
2674	157	517	t
2675	158	517	t
2676	159	517	t
2677	160	517	f
2678	161	517	t
2679	162	517	f
2680	163	517	t
2681	164	517	t
2682	165	517	t
2683	166	517	t
2684	167	517	t
2685	168	517	t
2686	169	518	f
2687	170	518	t
2688	172	518	t
2689	173	518	t
2690	174	518	t
2691	175	518	t
2692	176	518	t
2693	177	518	t
2694	178	518	t
2695	179	518	f
2696	180	518	t
2697	157	519	t
2698	158	519	t
2699	159	519	t
2700	160	519	f
2701	161	519	f
2702	162	519	t
2703	163	519	f
2704	164	519	t
2705	165	519	t
2706	166	519	t
2707	167	519	t
2708	168	519	t
2709	145	520	t
2710	146	520	t
2711	147	520	t
2712	148	520	t
2713	149	520	f
2714	150	520	t
2715	151	520	t
2716	152	520	t
2717	153	520	t
2718	154	520	t
2719	155	520	t
2720	156	520	t
2721	145	521	t
2722	146	521	t
2723	147	521	t
2724	148	521	t
2725	149	521	t
2726	151	521	t
2727	152	521	t
2728	153	521	t
2729	154	521	t
2730	155	521	t
2731	156	521	f
2732	169	522	t
2733	170	522	t
2734	171	522	t
2735	172	522	t
2736	173	522	t
2737	174	522	t
2738	175	522	f
2739	176	522	t
2740	177	522	t
2741	178	522	f
2742	179	522	t
2743	180	522	t
2744	157	523	t
2745	158	523	t
2746	159	523	t
2747	160	523	f
2748	161	523	t
2749	162	523	t
2750	164	523	t
2751	165	523	t
2752	166	523	t
2753	167	523	t
2754	168	523	t
2755	133	524	t
2756	134	524	t
2757	135	524	f
2758	136	524	f
2759	137	524	t
2760	138	524	t
2761	139	524	t
2762	140	524	t
2763	141	524	f
2764	142	524	t
2765	143	524	t
2766	144	524	t
2767	133	525	t
2768	134	525	t
2769	135	525	t
2770	136	525	t
2771	137	525	t
2772	138	525	t
2773	139	525	t
2774	140	525	t
2775	141	525	t
2776	142	525	t
2777	143	525	t
2778	144	525	t
2779	145	526	t
2780	146	526	t
2781	147	526	t
2782	148	526	t
2783	149	526	t
2784	151	526	t
2785	152	526	t
2786	153	526	t
2787	154	526	t
2788	155	526	f
2789	156	526	t
2790	169	527	f
2791	170	527	t
2792	171	527	t
2793	172	527	t
2794	174	527	t
2795	175	527	t
2796	176	527	t
2797	177	527	t
2798	178	527	t
2799	179	527	f
2800	180	527	t
2801	133	528	t
2802	134	528	t
2803	135	528	t
2804	136	528	t
2805	138	528	t
2806	139	528	t
2807	140	528	t
2808	141	528	t
2809	144	528	t
2810	133	529	t
2811	134	529	t
2812	135	529	t
2813	136	529	t
2814	138	529	t
2815	139	529	t
2816	140	529	t
2817	142	529	t
2818	143	529	t
2819	144	529	t
2820	133	530	t
2821	134	530	t
2822	135	530	f
2823	136	530	t
2824	137	530	t
2825	138	530	t
2826	139	530	t
2827	140	530	t
2828	141	530	t
2829	142	530	t
2830	143	530	t
2831	144	530	t
2832	133	531	t
2833	134	531	t
2834	135	531	t
2835	136	531	t
2836	137	531	t
2837	138	531	t
2838	140	531	t
2839	141	531	t
2840	142	531	t
2841	143	531	t
2842	144	531	t
2843	146	532	t
2844	147	532	t
2845	149	532	t
2846	150	532	t
2847	151	532	t
2848	152	532	t
2849	153	532	t
2850	154	532	t
2851	156	532	t
2852	145	533	t
2853	146	533	t
2854	147	533	t
2855	148	533	f
2856	149	533	t
2857	150	533	t
2858	151	533	t
2859	152	533	t
2860	153	533	f
2861	154	533	t
2862	155	533	t
2863	156	533	t
2864	169	534	t
2865	170	534	t
2866	171	534	t
2867	172	534	t
2868	173	534	f
2869	174	534	t
2870	175	534	t
2871	176	534	t
2872	177	534	t
2873	179	534	t
2874	180	534	t
2875	157	535	t
2876	158	535	t
2877	159	535	t
2878	160	535	t
2879	161	535	t
2880	162	535	t
2881	163	535	t
2882	164	535	t
2883	165	535	t
2884	166	535	t
2885	167	535	t
2886	168	535	f
2887	157	536	t
2888	158	536	t
2889	159	536	t
2890	160	536	t
2891	161	536	t
2892	162	536	t
2893	163	536	t
2894	164	536	t
2895	165	536	t
2896	166	536	t
2897	167	536	t
2898	168	536	t
2899	146	537	t
2900	147	537	t
2901	148	537	t
2902	149	537	t
2903	150	537	t
2904	151	537	t
2905	152	537	t
2906	153	537	t
2907	154	537	t
2908	155	537	t
2909	156	537	t
2910	157	538	t
2911	158	538	t
2912	159	538	f
2913	160	538	t
2914	161	538	t
2915	163	538	t
2916	164	538	t
2917	165	538	t
2918	166	538	t
2919	167	538	t
2920	168	538	t
2921	157	539	t
2922	158	539	t
2923	159	539	t
2924	160	539	t
2925	161	539	t
2926	162	539	t
2927	164	539	t
2928	165	539	t
2929	166	539	t
2930	167	539	t
2931	168	539	t
2932	169	540	t
2933	170	540	t
2934	171	540	t
2935	172	540	t
2936	173	540	t
2937	175	540	t
2938	176	540	f
2939	177	540	f
2940	179	540	t
2941	180	540	t
2942	157	541	t
2943	158	541	t
2944	159	541	t
2945	160	541	t
2946	161	541	t
2947	162	541	t
2948	163	541	t
2949	164	541	t
2950	165	541	t
2951	166	541	t
2952	167	541	t
2953	168	541	t
2954	145	542	t
2955	146	542	f
2956	147	542	t
2957	148	542	t
2958	149	542	t
2959	150	542	t
2960	151	542	t
2961	153	542	t
2962	154	542	t
2963	155	542	t
2964	156	542	t
2965	145	543	f
2966	146	543	t
2967	147	543	t
2968	148	543	t
2969	149	543	t
2970	150	543	t
2971	152	543	t
2972	153	543	t
2973	154	543	f
2974	155	543	t
2975	156	543	f
2976	169	544	t
2977	170	544	t
2978	171	544	t
2979	172	544	t
2980	173	544	t
2981	174	544	t
2982	175	544	t
2983	176	544	f
2984	177	544	t
2985	178	544	t
2986	179	544	t
2987	180	544	t
2988	157	545	t
2989	158	545	f
2990	160	545	t
2991	161	545	t
2992	162	545	t
2993	163	545	t
2994	164	545	t
2995	165	545	t
2996	166	545	t
2997	167	545	t
2998	168	545	t
2999	133	546	t
3000	134	546	t
3001	135	546	t
3002	136	546	t
3003	137	546	t
3004	138	546	f
3005	139	546	t
3006	140	546	f
3007	141	546	t
3008	142	546	t
3009	143	546	t
3010	144	546	t
3011	133	547	t
3012	135	547	f
3013	136	547	t
3014	137	547	t
3015	138	547	t
3016	140	547	t
3017	141	547	t
3018	142	547	t
3019	143	547	t
3020	144	547	t
3021	145	548	t
3022	146	548	t
3023	148	548	t
3024	149	548	f
3025	150	548	t
3026	151	548	t
3027	152	548	t
3028	153	548	t
3029	154	548	t
3030	155	548	t
3031	156	548	t
3032	169	549	t
3033	170	549	t
3034	171	549	t
3035	172	549	t
3036	173	549	t
3037	174	549	t
3038	175	549	t
3039	176	549	t
3040	177	549	t
3041	178	549	f
3042	179	549	f
3043	180	549	t
3044	133	550	t
3045	135	550	t
3046	136	550	t
3047	137	550	t
3048	138	550	t
3049	139	550	t
3050	140	550	f
3051	141	550	t
3052	142	550	t
3053	143	550	t
3054	144	550	t
3055	133	551	t
3056	134	551	t
3057	135	551	t
3058	136	551	t
3059	138	551	t
3060	139	551	f
3061	140	551	t
3062	141	551	t
3063	142	551	t
3064	143	551	t
3065	144	551	t
3066	133	552	t
3067	134	552	t
3068	135	552	t
3069	136	552	f
3070	137	552	t
3071	138	552	t
3072	139	552	t
3073	140	552	t
3074	141	552	t
3075	142	552	t
3076	143	552	t
3077	144	552	t
3078	133	553	t
3079	134	553	t
3080	136	553	t
3081	137	553	t
3082	138	553	t
3083	139	553	t
3084	140	553	t
3085	141	553	t
3086	142	553	f
3087	143	553	t
3088	144	553	t
3089	145	554	t
3090	146	554	t
3091	147	554	t
3092	148	554	t
3093	149	554	t
3094	150	554	t
3095	151	554	t
3096	152	554	t
3097	154	554	t
3098	155	554	t
3099	156	554	t
3100	145	555	t
3101	146	555	t
3102	147	555	t
3103	148	555	t
3104	150	555	t
3105	151	555	t
3106	152	555	t
3107	153	555	t
3108	154	555	t
3109	155	555	t
3110	156	555	t
3111	169	556	t
3112	170	556	t
3113	171	556	t
3114	172	556	f
3115	173	556	t
3116	174	556	f
3117	175	556	t
3118	176	556	f
3119	177	556	t
3120	178	556	f
3121	179	556	t
3122	180	556	t
3123	157	557	t
3124	158	557	t
3125	159	557	t
3126	160	557	t
3127	161	557	t
3128	162	557	t
3129	163	557	t
3130	164	557	t
3131	165	557	t
3132	166	557	t
3133	167	557	t
3134	168	557	f
3135	157	558	t
3136	158	558	t
3137	159	558	t
3138	160	558	t
3139	161	558	t
3140	162	558	t
3141	163	558	t
3142	164	558	t
3143	165	558	t
3144	166	558	t
3145	167	558	t
3146	168	558	f
3147	145	559	t
3148	146	559	t
3149	147	559	t
3150	148	559	t
3151	149	559	t
3152	150	559	t
3153	151	559	t
3154	152	559	t
3155	153	559	t
3156	154	559	t
3157	155	559	t
3158	156	559	t
3159	157	560	t
3160	158	560	t
3161	159	560	t
3162	160	560	t
3163	161	560	t
3164	162	560	t
3165	164	560	t
3166	165	560	t
3167	166	560	t
3168	168	560	t
3169	157	561	t
3170	158	561	t
3171	159	561	t
3172	160	561	t
3173	161	561	t
3174	162	561	t
3175	163	561	t
3176	164	561	t
3177	165	561	t
3178	166	561	t
3179	167	561	t
3180	168	561	t
3181	169	562	t
3182	170	562	t
3183	171	562	f
3184	172	562	t
3185	173	562	t
3186	174	562	t
3187	175	562	t
3188	176	562	t
3189	177	562	t
3190	178	562	t
3191	179	562	t
3192	180	562	t
3193	157	563	t
3194	158	563	t
3195	159	563	f
3196	160	563	t
3197	161	563	f
3198	162	563	t
3199	163	563	t
3200	164	563	t
3201	165	563	t
3202	166	563	t
3203	168	563	t
3204	145	564	t
3205	146	564	f
3206	147	564	t
3207	148	564	f
3208	149	564	t
3209	150	564	t
3210	151	564	t
3211	152	564	t
3212	153	564	t
3213	154	564	t
3214	155	564	t
3215	156	564	t
3216	145	565	t
3217	146	565	t
3218	147	565	f
3219	148	565	f
3220	149	565	t
3221	150	565	t
3222	151	565	t
3223	152	565	t
3224	153	565	t
3225	154	565	t
3226	155	565	t
3227	156	565	t
3228	169	566	t
3229	170	566	t
3230	171	566	t
3231	172	566	t
3232	173	566	t
3233	174	566	f
3234	175	566	t
3235	176	566	t
3236	177	566	t
3237	178	566	t
3238	179	566	t
3239	157	567	t
3240	158	567	f
3241	159	567	t
3242	161	567	t
3243	162	567	f
3244	163	567	f
3245	164	567	t
3246	165	567	t
3247	166	567	t
3248	167	567	t
3249	168	567	t
3250	133	568	t
3251	137	568	t
3252	138	568	t
3253	139	568	t
3254	140	568	t
3255	141	568	t
3256	142	568	t
3257	143	568	t
3258	144	568	t
3259	133	569	t
3260	134	569	t
3261	136	569	t
3262	137	569	t
3263	138	569	t
3264	140	569	t
3265	141	569	f
3266	142	569	t
3267	143	569	t
3268	144	569	t
3269	145	570	t
3270	146	570	t
3271	147	570	t
3272	149	570	t
3273	150	570	t
3274	151	570	t
3275	152	570	t
3276	153	570	t
3277	154	570	t
3278	155	570	t
3279	156	570	t
3280	169	571	t
3281	170	571	t
3282	171	571	t
3283	172	571	f
3284	173	571	t
3285	174	571	t
3286	175	571	f
3287	176	571	t
3288	177	571	t
3289	179	571	t
3290	180	571	t
3291	133	572	t
3292	134	572	t
3293	135	572	t
3294	136	572	t
3295	137	572	t
3296	138	572	t
3297	139	572	t
3298	141	572	t
3299	142	572	f
3300	143	572	t
3301	144	572	t
3302	133	573	t
3303	134	573	t
3304	135	573	t
3305	136	573	t
3306	137	573	t
3307	138	573	t
3308	139	573	t
3309	140	573	t
3310	141	573	f
3311	142	573	t
3312	143	573	t
3313	144	573	t
3314	133	574	t
3315	134	574	f
3316	135	574	t
3317	136	574	t
3318	137	574	t
3319	138	574	t
3320	139	574	t
3321	140	574	t
3322	141	574	t
3323	142	574	t
3324	143	574	t
3325	144	574	t
3326	133	575	t
3327	134	575	t
3328	135	575	t
3329	136	575	t
3330	138	575	t
3331	139	575	t
3332	140	575	t
3333	141	575	t
3334	142	575	t
3335	143	575	t
3336	144	575	t
3337	145	576	t
3338	146	576	t
3339	147	576	t
3340	149	576	t
3341	150	576	f
3342	151	576	f
3343	152	576	t
3344	153	576	t
3345	154	576	t
3346	155	576	t
3347	156	576	t
3348	145	577	t
3349	146	577	t
3350	147	577	t
3351	148	577	t
3352	149	577	t
3353	150	577	t
3354	151	577	t
3355	153	577	t
3356	154	577	t
3357	155	577	t
3358	156	577	t
3359	169	578	t
3360	170	578	t
3361	171	578	t
3362	172	578	t
3363	173	578	t
3364	174	578	t
3365	175	578	t
3366	176	578	t
3367	177	578	t
3368	178	578	t
3369	179	578	t
3370	180	578	t
3371	157	579	t
3372	158	579	t
3373	159	579	t
3374	160	579	t
3375	161	579	t
3376	162	579	t
3377	163	579	t
3378	164	579	t
3379	165	579	f
3380	166	579	t
3381	168	579	t
3382	157	580	t
3383	158	580	t
3384	159	580	t
3385	160	580	t
3386	161	580	t
3387	162	580	t
3388	163	580	t
3389	164	580	t
3390	165	580	t
3391	166	580	t
3392	168	580	t
3393	145	581	t
3394	146	581	t
3395	147	581	t
3396	149	581	t
3397	150	581	f
3398	151	581	t
3399	152	581	t
3400	153	581	t
3401	154	581	t
3402	155	581	t
3403	156	581	t
3404	157	582	t
3405	158	582	t
3406	159	582	t
3407	160	582	t
3408	162	582	t
3409	163	582	t
3410	164	582	t
3411	165	582	t
3412	166	582	t
3413	167	582	t
3414	157	583	t
3415	158	583	t
3416	159	583	t
3417	160	583	t
3418	161	583	t
3419	162	583	t
3420	163	583	t
3421	164	583	t
3422	166	583	t
3423	167	583	f
3424	168	583	t
3425	169	584	t
3426	170	584	t
3427	171	584	t
3428	172	584	t
3429	173	584	t
3430	174	584	t
3431	175	584	t
3432	176	584	t
3433	177	584	t
3434	178	584	t
3435	179	584	t
3436	180	584	t
3437	157	585	t
3438	158	585	t
3439	159	585	t
3440	160	585	t
3441	161	585	t
3442	162	585	t
3443	163	585	t
3444	164	585	t
3445	165	585	t
3446	166	585	f
3447	167	585	t
3448	145	586	t
3449	146	586	t
3450	147	586	t
3451	148	586	t
3452	149	586	f
3453	150	586	t
3454	151	586	f
3455	152	586	t
3456	153	586	t
3457	155	586	t
3458	156	586	f
3459	145	587	t
3460	146	587	t
3461	147	587	f
3462	148	587	t
3463	149	587	f
3464	150	587	t
3465	151	587	t
3466	153	587	t
3467	154	587	t
3468	155	587	t
3469	156	587	t
3470	169	588	f
3471	170	588	t
3472	171	588	t
3473	172	588	t
3474	173	588	t
3475	174	588	t
3476	175	588	t
3477	176	588	t
3478	177	588	t
3479	178	588	t
3480	179	588	t
3481	180	588	t
3482	157	589	t
3483	158	589	t
3484	160	589	t
3485	161	589	t
3486	162	589	t
3487	164	589	t
3488	165	589	t
3489	166	589	t
3490	167	589	t
3491	168	589	t
3492	133	590	t
3493	134	590	t
3494	135	590	t
3495	136	590	t
3496	137	590	t
3497	139	590	t
3498	140	590	t
3499	141	590	t
3500	143	590	t
3501	144	590	t
3502	134	591	t
3503	135	591	t
3504	136	591	t
3505	137	591	t
3506	138	591	t
3507	139	591	t
3508	140	591	t
3509	141	591	t
3510	142	591	t
3511	143	591	t
3512	144	591	t
3513	146	592	f
3514	147	592	t
3515	148	592	t
3516	149	592	t
3517	150	592	t
3518	151	592	t
3519	152	592	t
3520	153	592	t
3521	154	592	t
3522	155	592	t
3523	156	592	t
3524	169	593	t
3525	170	593	t
3526	172	593	t
3527	173	593	t
3528	174	593	t
3529	175	593	t
3530	176	593	t
3531	177	593	t
3532	178	593	t
3533	179	593	t
3534	180	593	t
3535	133	594	t
3536	134	594	t
3537	135	594	t
3538	136	594	t
3539	137	594	t
3540	138	594	t
3541	139	594	t
3542	140	594	t
3543	141	594	f
3544	142	594	t
3545	143	594	t
3546	144	594	t
3547	133	595	t
3548	134	595	f
3549	135	595	t
3550	136	595	t
3551	138	595	f
3552	139	595	t
3553	140	595	t
3554	141	595	t
3555	142	595	t
3556	143	595	t
3557	144	595	t
3558	133	596	t
3559	134	596	t
3560	135	596	t
3561	136	596	t
3562	137	596	t
3563	138	596	t
3564	139	596	t
3565	140	596	t
3566	141	596	t
3567	142	596	t
3568	144	596	t
3569	133	597	t
3570	134	597	t
3571	135	597	t
3572	136	597	t
3573	137	597	t
3574	138	597	t
3575	139	597	t
3576	140	597	t
3577	141	597	t
3578	142	597	t
3579	143	597	t
3580	144	597	t
3581	146	598	t
3582	147	598	t
3583	148	598	t
3584	149	598	t
3585	150	598	t
3586	151	598	t
3587	152	598	t
3588	153	598	t
3589	154	598	t
3590	156	598	t
3591	145	599	t
3592	146	599	t
3593	147	599	t
3594	148	599	t
3595	149	599	t
3596	150	599	t
3597	151	599	t
3598	152	599	t
3599	153	599	t
3600	154	599	t
3601	155	599	t
3602	156	599	t
3603	169	600	t
3604	170	600	t
3605	171	600	t
3606	172	600	t
3607	175	600	t
3608	176	600	t
3609	177	600	t
3610	178	600	t
3611	180	600	t
3612	157	601	t
3613	158	601	t
3614	159	601	t
3615	160	601	t
3616	161	601	t
3617	162	601	f
3618	163	601	t
3619	164	601	t
3620	166	601	t
3621	167	601	t
3622	168	601	f
3623	157	602	t
3624	158	602	t
3625	159	602	t
3626	160	602	t
3627	162	602	t
3628	163	602	t
3629	164	602	t
3630	165	602	t
3631	166	602	t
3632	167	602	t
3633	168	602	t
3634	146	603	t
3635	147	603	t
3636	148	603	t
3637	149	603	t
3638	150	603	f
3639	151	603	t
3640	152	603	t
3641	153	603	t
3642	154	603	f
3643	155	603	f
3644	156	603	t
3645	157	604	t
3646	158	604	t
3647	159	604	t
3648	160	604	t
3649	161	604	t
3650	162	604	t
3651	163	604	t
3652	164	604	t
3653	165	604	t
3654	166	604	t
3655	168	604	t
3656	157	605	t
3657	158	605	t
3658	159	605	t
3659	160	605	t
3660	161	605	t
3661	162	605	t
3662	163	605	t
3663	164	605	t
3664	165	605	t
3665	166	605	t
3666	167	605	t
3667	168	605	f
3668	169	606	t
3669	170	606	t
3670	171	606	t
3671	172	606	t
3672	173	606	t
3673	174	606	t
3674	175	606	t
3675	176	606	t
3676	179	606	t
3677	180	606	t
3678	157	607	t
3679	158	607	t
3680	159	607	t
3681	160	607	t
3682	161	607	t
3683	162	607	t
3684	163	607	t
3685	164	607	t
3686	165	607	t
3687	166	607	t
3688	167	607	t
3689	168	607	t
3690	145	608	t
3691	146	608	t
3692	147	608	t
3693	148	608	t
3694	149	608	t
3695	150	608	t
3696	151	608	t
3697	152	608	t
3698	153	608	t
3699	154	608	t
3700	155	608	f
3701	156	608	t
3702	145	609	f
3703	146	609	t
3704	147	609	t
3705	148	609	t
3706	149	609	t
3707	150	609	t
3708	151	609	t
3709	152	609	t
3710	153	609	t
3711	154	609	t
3712	155	609	t
3713	156	609	t
3714	169	610	t
3715	170	610	t
3716	171	610	t
3717	172	610	t
3718	173	610	t
3719	174	610	t
3720	175	610	t
3721	176	610	t
3722	177	610	t
3723	178	610	t
3724	179	610	t
3725	180	610	t
3726	157	611	t
3727	158	611	t
3728	159	611	t
3729	160	611	t
3730	161	611	t
3731	162	611	t
3732	163	611	t
3733	164	611	t
3734	165	611	t
3735	166	611	t
3736	167	611	t
3737	168	611	t
3738	133	612	t
3739	134	612	f
3740	135	612	t
3741	136	612	t
3742	137	612	t
3743	138	612	t
3744	139	612	t
3745	140	612	f
3746	141	612	t
3747	143	612	f
3748	144	612	t
3749	133	613	t
3750	134	613	t
3751	135	613	t
3752	136	613	t
3753	137	613	f
3754	138	613	t
3755	139	613	t
3756	140	613	f
3757	141	613	t
3758	142	613	t
3759	143	613	t
3760	144	613	t
3761	145	614	t
3762	146	614	t
3763	147	614	t
3764	148	614	t
3765	149	614	t
3766	150	614	t
3767	152	614	t
3768	153	614	t
3769	154	614	t
3770	169	615	t
3771	170	615	t
3772	171	615	t
3773	172	615	t
3774	173	615	t
3775	174	615	t
3776	175	615	t
3777	176	615	t
3778	177	615	t
3779	178	615	t
3780	179	615	t
3781	133	616	t
3782	134	616	t
3783	135	616	t
3784	136	616	t
3785	137	616	t
3786	138	616	t
3787	139	616	t
3788	140	616	t
3789	141	616	t
3790	142	616	t
3791	143	616	t
3792	133	617	t
3793	134	617	f
3794	135	617	t
3795	136	617	f
3796	137	617	t
3797	138	617	t
3798	139	617	t
3799	140	617	t
3800	141	617	f
3801	143	617	t
3802	144	617	f
3803	133	618	t
3804	134	618	t
3805	135	618	t
3806	136	618	t
3807	137	618	t
3808	138	618	t
3809	139	618	t
3810	140	618	t
3811	141	618	t
3812	142	618	t
3813	143	618	t
3814	144	618	t
3815	133	619	t
3816	134	619	t
3817	135	619	t
3818	136	619	t
3819	137	619	t
3820	138	619	t
3821	139	619	t
3822	140	619	t
3823	142	619	t
3824	143	619	t
3825	144	619	t
3826	145	620	t
3827	146	620	t
3828	147	620	t
3829	149	620	t
3830	150	620	t
3831	151	620	t
3832	152	620	t
3833	153	620	t
3834	154	620	f
3835	155	620	f
3836	156	620	t
3837	145	621	t
3838	146	621	t
3839	147	621	t
3840	148	621	t
3841	149	621	t
3842	150	621	t
3843	151	621	t
3844	152	621	t
3845	153	621	t
3846	154	621	t
3847	155	621	t
3848	156	621	t
3849	169	622	t
3850	170	622	t
3851	171	622	f
3852	172	622	t
3853	173	622	t
3854	174	622	t
3855	178	622	t
3856	179	622	t
3857	180	622	t
3858	157	623	t
3859	158	623	t
3860	159	623	t
3861	160	623	t
3862	161	623	t
3863	162	623	t
3864	164	623	f
3865	165	623	t
3866	166	623	t
3867	167	623	t
3868	168	623	t
3869	157	624	t
3870	158	624	t
3871	159	624	t
3872	160	624	t
3873	161	624	t
3874	162	624	t
3875	163	624	t
3876	164	624	t
3877	165	624	t
3878	166	624	t
3879	167	624	t
3880	168	624	t
3881	146	625	f
3882	147	625	t
3883	148	625	t
3884	150	625	t
3885	151	625	t
3886	152	625	t
3887	153	625	t
3888	154	625	t
3889	155	625	t
3890	156	625	t
3891	157	626	t
3892	158	626	t
3893	159	626	t
3894	160	626	t
3895	161	626	t
3896	162	626	t
3897	163	626	t
3898	165	626	t
3899	166	626	t
3900	167	626	t
3901	168	626	t
\.


--
-- Data for Name: student; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.student (id, name, group_id, phone) FROM stdin;
133	Абрамов Александр	27	\N
134	Белов Артём	27	\N
135	Волков Василий	27	\N
136	Григорьев Денис	27	\N
137	Данилов Елена	27	\N
138	Ефимов Кирилл	27	\N
139	Жуков Людмила	27	\N
140	Зайцев Никита	27	\N
141	Ильюшенко Полина	27	\N
142	Ковалёв Сергей	27	\N
143	Лебедев Юлия	27	\N
144	Масюк Алёна	27	\N
145	Новиков Виктория	28	\N
146	Осипов Диана	28	\N
147	Панов Игорь	28	\N
148	Рыков Ксения	28	\N
149	Савельев Максим	28	\N
150	Терентьев Ольга	28	\N
151	Усов Роман	28	\N
152	Фролов Татьяна	28	\N
153	Хомутов Ярослав	28	\N
154	Цветков Алина	28	\N
155	Чернов Валентина	28	\N
156	Шаппо Глеб	28	\N
157	Щербак Инна	29	\N
158	Якубович Леонид	29	\N
159	Богданов Маргарита	29	\N
160	Кручков Павел	29	\N
161	Литвин Светлана	29	\N
162	Марчук Фёдор	29	\N
163	Носов Александр	29	\N
164	Пилипчук Артём	29	\N
165	Абрамов Василий	29	\N
166	Белов Денис	29	\N
167	Волков Елена	29	\N
168	Григорьев Кирилл	29	\N
169	Данилов Никита	30	\N
170	Ефимов Полина	30	\N
171	Жуков Сергей	30	\N
172	Зайцев Юлия	30	\N
173	Ильюшенко Алёна	30	\N
174	Ковалёв Вадим	30	\N
175	Лебедев Виктория	30	\N
176	Масюк Диана	30	\N
177	Новиков Игорь	30	\N
178	Осипов Ксения	30	\N
179	Панов Максим	30	\N
180	Рыков Ольга	30	\N
\.


--
-- Data for Name: study_group; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.study_group (id, name, year) FROM stdin;
27	ИВТ-21	2021
28	ПИ-22	2022
29	ЭК-21	2021
30	БИТ-23	2023
31	25ПИ1д	2025
32	24ИСиТ1д	2024
33	24МИ1д	2024
34	24МФ1д	2024
35	25ИСиТ1д	2025
36	25ПИнж1д	2025
37	25УИР1д	2025
38	24ПИнж1д	2024
39	23ПИнж1д	2023
40	23ПИ1д	2023
41	26ПИ1д	2026
42	25ПМ1д	2025
43	23ИСиТ1д	2023
44	26ИСиТ1д	2026
45	26ПИнж1д	2026
46	26ПМ1д	2026
47	23ФМО1д	2023
48	26МИ1д	2026
49	26МФ1д	2026
50	25МИ1д	2025
51	25МИ2д	2025
52	25МФ1д	2025
\.


--
-- Data for Name: teacher; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.teacher (id, name, "position", academic_degree, academic_title, department_id, superior_id, phone, office) FROM stdin;
128	Иванов Иван Иванович	доцент	кандидат технических наук	доцент	12	\N	+375 29 512 40 11	1-318
129	Петрова Анна Сергеевна	профессор	доктор технических наук	профессор	12	\N	+375 29 512 40 12	1-320
130	Сидоров Пётр Николаевич	старший преподаватель			13	\N	+375 29 512 40 13	3-105
131	Кузнецова Мария Александровна	доцент	кандидат экономических наук	доцент	14	\N	+375 29 512 40 14	4-118
132	Мороз Дмитрий Олегович	ассистент			13	\N	+375 29 512 40 15	3-107
183	Ермоченко Светлана Александровна	преподаватель			\N	\N		
184	Подоксенов Максим Николаевич	преподаватель			\N	\N		
185	Бородич Светлана Михайловна	преподаватель			\N	\N		
\.


--
-- Data for Name: teacher_login_key; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.teacher_login_key (id, teacher_id, key_hash, key_prefix, issued_at, expires_at, revoked_at, last_used_at, created_by) FROM stdin;
1	129	9513ddc611b80824e38c3bd6ed8a2ecb942ff960a9992ec31548a3e1b3d9e741	WZVS	2026-10-13 17:05:50.409005+00	2026-11-12 17:05:50.403+00	2026-10-13 17:06:20.147676+00	2026-10-13 17:05:55.094256+00	181
4	129	2bbd4e176371170a802d6bee5faa9945343b06ab5f399f72b702f6d424041a2a	K47P	2026-10-13 17:06:20.164541+00	2026-11-12 17:06:44.864825+00	\N	2026-10-13 17:06:20.257317+00	181
\.


--
-- Name: app_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.app_user_id_seq', 192, true);


--
-- Name: auth_session_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.auth_session_id_seq', 37, true);


--
-- Name: class_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.class_id_seq', 756, true);


--
-- Name: deanery_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.deanery_id_seq', 11, true);


--
-- Name: department_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.department_id_seq', 14, true);


--
-- Name: device_invitation_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.device_invitation_id_seq', 11, true);


--
-- Name: discipline_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.discipline_id_seq', 70, true);


--
-- Name: status_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.status_id_seq', 3902, true);


--
-- Name: study_group_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.study_group_id_seq', 52, true);


--
-- Name: teacher_login_key_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.teacher_login_key_id_seq', 4, true);


--
-- Name: hdb_action_log hdb_action_log_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_action_log
    ADD CONSTRAINT hdb_action_log_pkey PRIMARY KEY (id);


--
-- Name: hdb_cron_event_invocation_logs hdb_cron_event_invocation_logs_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_cron_event_invocation_logs
    ADD CONSTRAINT hdb_cron_event_invocation_logs_pkey PRIMARY KEY (id);


--
-- Name: hdb_cron_events hdb_cron_events_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_cron_events
    ADD CONSTRAINT hdb_cron_events_pkey PRIMARY KEY (id);


--
-- Name: hdb_metadata hdb_metadata_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_metadata
    ADD CONSTRAINT hdb_metadata_pkey PRIMARY KEY (id);


--
-- Name: hdb_metadata hdb_metadata_resource_version_key; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_metadata
    ADD CONSTRAINT hdb_metadata_resource_version_key UNIQUE (resource_version);


--
-- Name: hdb_scheduled_event_invocation_logs hdb_scheduled_event_invocation_logs_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_scheduled_event_invocation_logs
    ADD CONSTRAINT hdb_scheduled_event_invocation_logs_pkey PRIMARY KEY (id);


--
-- Name: hdb_scheduled_events hdb_scheduled_events_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_scheduled_events
    ADD CONSTRAINT hdb_scheduled_events_pkey PRIMARY KEY (id);


--
-- Name: hdb_schema_notifications hdb_schema_notifications_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_schema_notifications
    ADD CONSTRAINT hdb_schema_notifications_pkey PRIMARY KEY (id);


--
-- Name: hdb_version hdb_version_pkey; Type: CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_version
    ADD CONSTRAINT hdb_version_pkey PRIMARY KEY (hasura_uuid);


--
-- Name: app_user app_user_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_user
    ADD CONSTRAINT app_user_email_key UNIQUE (email);


--
-- Name: app_user app_user_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_user
    ADD CONSTRAINT app_user_pkey PRIMARY KEY (id);


--
-- Name: auth_session auth_session_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_session
    ADD CONSTRAINT auth_session_pkey PRIMARY KEY (id);


--
-- Name: auth_session auth_session_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_session
    ADD CONSTRAINT auth_session_token_hash_key UNIQUE (token_hash);


--
-- Name: class class_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class
    ADD CONSTRAINT class_pkey PRIMARY KEY (id);


--
-- Name: deanery deanery_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deanery
    ADD CONSTRAINT deanery_name_key UNIQUE (name);


--
-- Name: deanery deanery_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deanery
    ADD CONSTRAINT deanery_pkey PRIMARY KEY (id);


--
-- Name: department department_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_name_key UNIQUE (name);


--
-- Name: department department_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_pkey PRIMARY KEY (id);


--
-- Name: device device_device_uid_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device
    ADD CONSTRAINT device_device_uid_key UNIQUE (device_uid);


--
-- Name: device_invitation device_invitation_code_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device_invitation
    ADD CONSTRAINT device_invitation_code_hash_key UNIQUE (code_hash);


--
-- Name: device_invitation device_invitation_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device_invitation
    ADD CONSTRAINT device_invitation_pkey PRIMARY KEY (id);


--
-- Name: device device_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device
    ADD CONSTRAINT device_pkey PRIMARY KEY (id);


--
-- Name: discipline discipline_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discipline
    ADD CONSTRAINT discipline_pkey PRIMARY KEY (id);


--
-- Name: status status_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.status
    ADD CONSTRAINT status_pkey PRIMARY KEY (id);


--
-- Name: status status_student_class_uq; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.status
    ADD CONSTRAINT status_student_class_uq UNIQUE (student_id, class_id);


--
-- Name: student student_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student
    ADD CONSTRAINT student_pkey PRIMARY KEY (id);


--
-- Name: study_group study_group_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.study_group
    ADD CONSTRAINT study_group_name_key UNIQUE (name);


--
-- Name: study_group study_group_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.study_group
    ADD CONSTRAINT study_group_pkey PRIMARY KEY (id);


--
-- Name: teacher_login_key teacher_login_key_key_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key
    ADD CONSTRAINT teacher_login_key_key_hash_key UNIQUE (key_hash);


--
-- Name: teacher_login_key teacher_login_key_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key
    ADD CONSTRAINT teacher_login_key_pkey PRIMARY KEY (id);


--
-- Name: teacher teacher_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher
    ADD CONSTRAINT teacher_pkey PRIMARY KEY (id);


--
-- Name: hdb_cron_event_invocation_event_id; Type: INDEX; Schema: hdb_catalog; Owner: postgres
--

CREATE INDEX hdb_cron_event_invocation_event_id ON hdb_catalog.hdb_cron_event_invocation_logs USING btree (event_id);


--
-- Name: hdb_cron_event_status; Type: INDEX; Schema: hdb_catalog; Owner: postgres
--

CREATE INDEX hdb_cron_event_status ON hdb_catalog.hdb_cron_events USING btree (status);


--
-- Name: hdb_cron_events_unique_scheduled; Type: INDEX; Schema: hdb_catalog; Owner: postgres
--

CREATE UNIQUE INDEX hdb_cron_events_unique_scheduled ON hdb_catalog.hdb_cron_events USING btree (trigger_name, scheduled_time) WHERE (status = 'scheduled'::text);


--
-- Name: hdb_scheduled_event_status; Type: INDEX; Schema: hdb_catalog; Owner: postgres
--

CREATE INDEX hdb_scheduled_event_status ON hdb_catalog.hdb_scheduled_events USING btree (status);


--
-- Name: hdb_version_one_row; Type: INDEX; Schema: hdb_catalog; Owner: postgres
--

CREATE UNIQUE INDEX hdb_version_one_row ON hdb_catalog.hdb_version USING btree (((version IS NOT NULL)));


--
-- Name: auth_session_expires_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX auth_session_expires_at_idx ON public.auth_session USING btree (expires_at);


--
-- Name: auth_session_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX auth_session_user_id_idx ON public.auth_session USING btree (user_id);


--
-- Name: device_invitation_teacher_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX device_invitation_teacher_idx ON public.device_invitation USING btree (teacher_id);


--
-- Name: teacher_login_key_prefix_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX teacher_login_key_prefix_idx ON public.teacher_login_key USING btree (key_prefix);


--
-- Name: teacher_login_key_teacher_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX teacher_login_key_teacher_idx ON public.teacher_login_key USING btree (teacher_id);


--
-- Name: hdb_cron_event_invocation_logs hdb_cron_event_invocation_logs_event_id_fkey; Type: FK CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_cron_event_invocation_logs
    ADD CONSTRAINT hdb_cron_event_invocation_logs_event_id_fkey FOREIGN KEY (event_id) REFERENCES hdb_catalog.hdb_cron_events(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: hdb_scheduled_event_invocation_logs hdb_scheduled_event_invocation_logs_event_id_fkey; Type: FK CONSTRAINT; Schema: hdb_catalog; Owner: postgres
--

ALTER TABLE ONLY hdb_catalog.hdb_scheduled_event_invocation_logs
    ADD CONSTRAINT hdb_scheduled_event_invocation_logs_event_id_fkey FOREIGN KEY (event_id) REFERENCES hdb_catalog.hdb_scheduled_events(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: auth_session auth_session_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_session
    ADD CONSTRAINT auth_session_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_user(id) ON DELETE CASCADE;


--
-- Name: class class_discipline_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.class
    ADD CONSTRAINT class_discipline_id_fkey FOREIGN KEY (discipline_id) REFERENCES public.discipline(id);


--
-- Name: department department_deanery_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_deanery_id_fkey FOREIGN KEY (deanery_id) REFERENCES public.deanery(id);


--
-- Name: device device_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device
    ADD CONSTRAINT device_id_fkey FOREIGN KEY (id) REFERENCES public.teacher(id);


--
-- Name: device_invitation device_invitation_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device_invitation
    ADD CONSTRAINT device_invitation_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher(id);


--
-- Name: discipline discipline_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discipline
    ADD CONSTRAINT discipline_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.study_group(id);


--
-- Name: discipline discipline_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discipline
    ADD CONSTRAINT discipline_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher(id);


--
-- Name: status status_class_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.status
    ADD CONSTRAINT status_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.class(id);


--
-- Name: status status_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.status
    ADD CONSTRAINT status_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.student(id);


--
-- Name: student student_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student
    ADD CONSTRAINT student_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.study_group(id);


--
-- Name: student student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student
    ADD CONSTRAINT student_id_fkey FOREIGN KEY (id) REFERENCES public.app_user(id);


--
-- Name: teacher teacher_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher
    ADD CONSTRAINT teacher_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.department(id);


--
-- Name: teacher teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher
    ADD CONSTRAINT teacher_id_fkey FOREIGN KEY (id) REFERENCES public.app_user(id);


--
-- Name: teacher_login_key teacher_login_key_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key
    ADD CONSTRAINT teacher_login_key_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.app_user(id);


--
-- Name: teacher_login_key teacher_login_key_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key
    ADD CONSTRAINT teacher_login_key_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher(id) ON DELETE CASCADE;


--
-- Name: teacher teacher_superior_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher
    ADD CONSTRAINT teacher_superior_id_fkey FOREIGN KEY (superior_id) REFERENCES public.teacher(id);


--
-- PostgreSQL database dump complete
--

\unrestrict 4ZKKop9IDRiYfIaPamdrhz4LfjRPLwWXAJtuHFSY9nzVelg3Ej7eNK3zbxk9foI

