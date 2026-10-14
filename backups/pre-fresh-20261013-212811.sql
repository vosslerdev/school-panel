--
-- PostgreSQL database dump
--

\restrict zyhDM807ftgBzeS3HoHumq2b19nw73GKUIghnf9Bn2xdXiZR0HFYlaaqfoWA5Fo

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
    academic_degree text,
    academic_title text,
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
193	probe-ui@vsu.by	scrypt$16384$8$3$TlM_2IbS-BjjB57K4fTo6g$FyTDETx7FBoYdz69wvUEhsHf1oQOhKsgxxzX7YRjOh0	ADMIN
181	qa-admin@vsu.by	scrypt$16384$8$3$hIU0uT2zvXoIhdCgOEj4CQ$0I4oJ87jtYsFz19mOSZXEIrvLtuOAJcxiyfySce6jrs	ADMIN
195	lox1@vsu.by	scrypt$16384$8$3$5CWlc54I6VJDzhAxiLuC7Q$djWkyp45OYGXODen4JUzNkG3eZC6OCTS8CEvOnLL4Vk	TEACHER
127	admin@vsu.by	scrypt$16384$8$3$B8Y3pFxPiaYBsPBB3L_sqw$9wbLtgEIgSiD-TL7klKuxItf9VCwTc3hX3NFrdthA2E	ADMIN
183	ermochenko@vsu.by	scrypt$16384$8$3$PaE_KQI5qxdtj3F1EzrOcA$u6AvmPOj0RIhYTEV4YuZ1X1KcTVeKps93fLoKrBT8-0	TEACHER
184	podoksenov@vsu.by	scrypt$16384$8$3$yaEOASkywNe6aPvpucjk8w$g53imwvw18UKVgNzaZH8GArzK5LYTb593ie40HIeCgs	TEACHER
185	borodich@vsu.by	scrypt$16384$8$3$ITxp5N7NS6beDCILXAHshA$B3_TMrxq-vfntjfGIntlIZ76VU00sm0SXFwVO7R0ulo	TEACHER
196	n.molodechkin@vsu.by	scrypt$16384$8$3$QwVprTVb7JM3lkVTeft-fg$D86UZHzy1mGIsrdw-v9PgKVXLWmCpkBXSqGOoMQtbQ4	TEACHER
197	r.zagorulko@vsu.by	scrypt$16384$8$3$qrzMCSGEVBxBB5q5o_eSSg$4jjaRfYkLcZh51saTiUemvWFV5bqkrOp_hici-Wq-oU	TEACHER
\.


--
-- Data for Name: auth_session; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.auth_session (id, user_id, token_hash, user_agent, ip, created_at, expires_at, revoked_at) FROM stdin;
31	127	016338844a75bc1e629872ac2080ce9d4d7a91e695d00a015e1e11d28f8c1970	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:00:09.823718+00	2026-11-12 18:00:09.799+00	2026-10-13 18:15:37.973956+00
44	127	0e09c73350cc3a8433b3a6892fb727d9f4465abe821edc10a5642d825331f708	\N	\N	2026-10-13 18:15:37.995392+00	2026-11-12 18:15:37.99+00	2026-10-13 18:17:07.052951+00
8	181	111f7a961eac788bb174e11eec40e01ca46fe243d4718685046f4a06bf4d1172	curl/8.7.1	::1	2026-10-13 17:05:50.32734+00	2026-11-12 17:05:50.319+00	\N
12	181	cbca7b0737fdbad2ac5276f11563e3370e89339c00af2f37181caa1795ec69a4	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:07:32.868121+00	2026-11-12 17:07:32.857+00	\N
13	127	a06f8d23a90fd15d3dedec970e6828f18683ac6fc981c80a005a445365cd375d	curl/8.7.1	::1	2026-10-13 17:08:53.855964+00	2026-11-12 17:08:53.851+00	\N
15	127	d2dc3d474aa86e83d40abc2e8191be38ba739e3f67743ff640fe5e083c6e7768	curl/8.7.1	::1	2026-10-13 17:11:24.295864+00	2026-11-12 17:11:24.277+00	\N
18	127	8e0d5fa64294d51a921a17d7513be55512303b506fd286074041ebbc8777a6e5	curl/8.7.1	::1	2026-10-13 17:24:18.150856+00	2026-11-12 17:24:18.139+00	\N
19	181	c37775bf2f394bde6690c3bb46c1be9f51415bea846686ba4d6897f6206e4181	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:33:13.149087+00	2026-11-12 17:33:13.144+00	\N
21	127	7d2c33707cd14ec033954c5d5f924bf7182be77b240bef3e1ec20b7ddb6bf04c	curl/8.7.1	::1	2026-10-13 17:34:37.058743+00	2026-11-12 17:34:37.05+00	\N
20	127	9ce29ac25815eccbf1e05b6647c2460ae1ea50d417a7dfd1a9b854136a927416	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:33:22.666909+00	2026-11-12 17:33:22.66+00	2026-10-13 17:34:37.554773+00
22	127	80a26e141f2072dfcf3f908eeb14ff1dc3ed9939a0f3cf49f3fad9a28eb06eb8	Python-urllib/3.14	::1	2026-10-13 17:34:56.603905+00	2026-11-12 17:34:56.596+00	\N
23	127	c5190012ca68a3c6e752ca5c4032b23745b6daea28fe033d6abb912cabbb3656	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 17:48:32.451999+00	2026-11-12 17:48:32.426+00	2026-10-13 17:54:26.280287+00
32	127	544808b9d5888a28576086bb61a5e19a241b5a2e29c13ef5f3b129e74caf9fd9	curl/8.7.1	::1	2026-10-13 18:00:16.288896+00	2026-11-12 18:00:16.285+00	\N
33	127	5e4930a13bf62fa7a1da54eb3f676413defe36a87c006b08fe561c8bd50694b9	curl/8.7.1	::1	2026-10-13 18:00:50.956673+00	2026-11-12 18:00:50.948+00	\N
34	127	18e15ab492779ae6d221709ab7b68fc900ad884e95e4b6e0f6b76585d7ef8aea	curl/8.7.1	::1	2026-10-13 18:00:51.117898+00	2026-11-12 18:00:51.113+00	\N
35	127	dcc8c31255a346ffa79c8e301b985408ac6ffbc65b39d581b7a3d7af08de2108	curl/8.7.1	::1	2026-10-13 18:00:51.268934+00	2026-11-12 18:00:51.264+00	\N
36	127	5ebd80fd3bb19bcd1fe608fb159a71f607836385c1896bc8b3d252fae3ecd042	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:01:25.973242+00	2026-11-12 18:01:25.968+00	\N
37	181	2ceefe2500d9a35e3eccce9fb935f6286dc5a851fe9da92e2632016511699100	curl/8.7.1	::1	2026-10-13 18:02:50.352228+00	2026-11-12 18:02:50.33+00	\N
38	193	88225badf848b7f67d9c2bcd3349f38ab5f82413972608f675091af64f4d9957	curl/8.7.1	::1	2026-10-13 18:06:11.526604+00	2026-11-12 18:06:11.375+00	\N
39	193	0776a0e8e989f06cf27a9f12918d40fb00c0cd23a191506a16b01ffc42107a93	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:08:00.937873+00	2026-11-12 18:08:00.924+00	\N
40	127	39d9349e917f396856c3a92638253b894ff7eccbf5b5e35a8b01e6c43f7b26a4	curl/8.7.1	::1	2026-10-13 18:08:22.573555+00	2026-11-12 18:08:22.563+00	\N
41	127	e54f32dd0d7a76655eef23b1ffea4083f2a8d43df4f9bf41d7e775dbee494f88	curl/8.7.1	::1	2026-10-13 18:08:23.414488+00	2026-11-12 18:08:23.41+00	\N
42	127	327fed597f605ad4313ea6c0ed6491f1332250c662f96c0c7cf8774532f38d61	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:08:36.521436+00	2026-11-12 18:08:36.505+00	\N
43	127	172c36e1137edfdd8ba0a1ca9f57e3a8e4d500501dd8eefb3425c092746a05cf	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:15:26.051116+00	2026-11-12 18:15:26.043+00	\N
45	127	fb9774e6794601770fb8c19351a87e4aa355bbe95589e48e9cd7493c17dd9b58	curl/8.7.1	::1	2026-10-13 18:19:05.601764+00	2026-11-12 18:19:05.589+00	\N
47	193	d3a5afd2bff9bad728ee7c69cb267e20c154d657d254e870d96c825c8fcc7a6f	curl/8.7.1	::1	2026-10-13 18:21:12.345943+00	2026-11-12 18:21:12.325+00	2026-10-13 18:21:12.459072+00
48	193	d6649555bad008ba1aa2849c781e80619991568f326c392ef81ca8150df845d9	\N	\N	2026-10-13 18:21:12.472793+00	2026-11-12 18:21:12.47+00	\N
49	193	fbfd5f9050a50953523249c2efe9e953a6d5449eab9c85b546b4da84c096b362	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:21:22.010275+00	2026-11-12 18:21:21.994+00	\N
50	193	add754655300c8fe91070c833bd630ad89e66e46880af76de1e3a678cd6190c9	curl/8.7.1	::1	2026-10-13 18:24:36.502004+00	2026-11-12 18:24:36.498+00	\N
46	127	285aa62614ca049957090f0c80214e5a7fec8f994aad23a170165d4d00951baf	Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	::1	2026-10-13 18:19:47.757534+00	2026-11-12 18:19:47.747+00	2026-10-13 18:28:02.005109+00
\.


--
-- Data for Name: class; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.class (id, discipline_id, date, time_start, time_end, room) FROM stdin;
757	71	2026-09-01	08:00:00	09:25:00	143
758	72	2026-09-01	08:00:00	09:25:00	617
759	73	2026-09-01	08:00:00	09:25:00	617
760	74	2026-09-01	09:35:00	11:00:00	425
761	75	2026-09-01	09:35:00	11:00:00	425
762	76	2026-09-01	11:30:00	12:55:00	534
763	77	2026-09-01	13:05:00	14:30:00	531
764	78	2026-09-02	08:00:00	09:25:00	128
765	74	2026-09-02	11:30:00	12:55:00	521
766	75	2026-09-02	11:30:00	12:55:00	521
767	77	2026-09-02	11:30:00	12:55:00	113
768	79	2026-09-02	14:40:00	16:05:00	119
769	80	2026-09-02	14:40:00	16:05:00	119
770	76	2026-09-03	08:00:00	09:25:00	530
771	78	2026-09-03	09:35:00	11:00:00	303
772	71	2026-09-04	08:00:00	09:25:00	113
773	79	2026-09-04	11:30:00	12:55:00	427
774	80	2026-09-04	11:30:00	12:55:00	427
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
\.


--
-- Data for Name: deanery; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.deanery (id, name, room, phone) FROM stdin;
12	Лохи	301	Не знаю
\.


--
-- Data for Name: department; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.department (id, name, deanery_id) FROM stdin;
15	Лошары	12
\.


--
-- Data for Name: device; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.device (id, device_uid, open_key) FROM stdin;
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
71	Базы данных	196	35
72	Педагогика	197	50
73	Педагогика	197	51
74	Инновационные практики в образовании	197	33
75	Инновационные практики в образовании	197	34
76	Педагогика	197	52
77	Модели данных и системы управления базами данных	196	53
78	Системы баз данных	196	54
79	Основы психологии и педагогики	197	48
80	Основы психологии и педагогики	197	49
59	Автоматизация тестирования	195	40
\.


--
-- Data for Name: status; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.status (id, student_id, class_id, present) FROM stdin;
\.


--
-- Data for Name: student; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.student (id, name, group_id, phone) FROM stdin;
\.


--
-- Data for Name: study_group; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.study_group (id, name, year) FROM stdin;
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
53	24ПИ1д	2024
54	24УИР1д	2024
\.


--
-- Data for Name: teacher; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.teacher (id, name, "position", academic_degree, academic_title, department_id, superior_id, phone, office) FROM stdin;
183	Ермоченко Светлана Александровна	преподаватель			\N	\N		
184	Подоксенов Максим Николаевич	преподаватель			\N	\N		
185	Бородич Светлана Михайловна	преподаватель			\N	\N		
196	Молодечкин Н. А.	Преподаватель			\N	\N	\N	\N
197	Загорулько Р. В.	Преподаватель			\N	\N	\N	\N
195	Лох Лохович Лоханов	Старшний преподаватель		Лоховское	15	185	не знаю	301
\.


--
-- Data for Name: teacher_login_key; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.teacher_login_key (id, teacher_id, key_hash, key_prefix, issued_at, expires_at, revoked_at, last_used_at, created_by) FROM stdin;
\.


--
-- Name: app_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.app_user_id_seq', 198, true);


--
-- Name: auth_session_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.auth_session_id_seq', 50, true);


--
-- Name: class_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.class_id_seq', 774, true);


--
-- Name: deanery_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.deanery_id_seq', 12, true);


--
-- Name: department_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.department_id_seq', 15, true);


--
-- Name: device_invitation_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.device_invitation_id_seq', 11, true);


--
-- Name: discipline_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.discipline_id_seq', 80, true);


--
-- Name: status_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.status_id_seq', 3902, true);


--
-- Name: study_group_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.study_group_id_seq', 54, true);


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
    ADD CONSTRAINT device_id_fkey FOREIGN KEY (id) REFERENCES public.teacher(id) ON DELETE CASCADE;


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
    ADD CONSTRAINT teacher_login_key_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.app_user(id) ON DELETE SET NULL;


--
-- Name: teacher_login_key teacher_login_key_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher_login_key
    ADD CONSTRAINT teacher_login_key_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher(id) ON DELETE CASCADE;


--
-- Name: teacher teacher_superior_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teacher
    ADD CONSTRAINT teacher_superior_id_fkey FOREIGN KEY (superior_id) REFERENCES public.teacher(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict zyhDM807ftgBzeS3HoHumq2b19nw73GKUIghnf9Bn2xdXiZR0HFYlaaqfoWA5Fo

