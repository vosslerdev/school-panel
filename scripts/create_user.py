"""Создание или сброс пароля пользователя (app_user) через GraphQL Constellation.

Пароль хешируется scrypt в том же формате, что и web-клиент
(web/lib/password.ts): scrypt$N$r$p$salt-b64url$hash-b64url.

Почта создаётся в корпоративном домене ВГУ: достаточно указать имя ящика,
домен подставится. Указанный домен (в т.ч. сторонний) не переписывается.

Примеры:
    python3 scripts/create_user.py --email admin --role ADMIN
    python3 scripts/create_user.py --email ivanov --role TEACHER \
        --teacher --name "Иванов Иван Иванович"
    python3 scripts/create_user.py --email a.petrov --role STUDENT \
        --student --group-id 1
    python3 scripts/create_user.py --email admin --reset
"""

import argparse
import base64
import getpass
import hashlib
import json
import os
import secrets
import urllib.request

GRAPHQL = os.environ.get("GRAPHQL_ENDPOINT", "http://localhost:8000/v1/graphql")
ADMIN_SECRET = os.environ.get("NHOST_ADMIN_SECRET", "nhost-admin-secret")

EMAIL_DOMAIN = os.environ.get("COMPANY_EMAIL_DOMAIN", "vsu.by")

SCRYPT_N = 16384
SCRYPT_R = 8
SCRYPT_P = 3
KEY_LEN = 32


def full_email(raw: str) -> str:
    """Дополняет имя ящика доменом компании; готовый адрес не меняет."""
    value = raw.strip().lower()
    if not value or "@" in value:
        return value
    return f"{value}@{EMAIL_DOMAIN}"


def b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=KEY_LEN,
        maxmem=128 * SCRYPT_N * SCRYPT_R * 2,
    )
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${b64url(salt)}${b64url(digest)}"


def graphql(query: str, variables: dict) -> dict:
    payload = json.dumps({"query": query, "variables": variables}).encode()
    req = urllib.request.Request(
        GRAPHQL,
        data=payload,
        headers={"Content-Type": "application/json", "x-hasura-admin-secret": ADMIN_SECRET},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        body = json.load(resp)
    if body.get("errors"):
        raise SystemExit("GraphQL error: " + "; ".join(e["message"] for e in body["errors"]))
    return body["data"]


FIND = """
query Find($email: String!) {
  app_user(where: { email: { _eq: $email } }, limit: 1) { id email role }
}
"""

UPDATE = """
mutation Update($id: Int!, $hash: String!, $role: String!) {
  update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash, role: $role }) {
    returning { id }
  }
}
"""

INSERT_USER = """
mutation Insert($email: String!, $hash: String!, $role: String!) {
  insert_app_user(objects: [{ email: $email, password_hash: $hash, role: $role }]) {
    returning { id email role }
  }
}
"""

INSERT_TEACHER = """
mutation Insert($id: Int!, $name: String!) {
  insert_teacher(objects: [{ id: $id, name: $name, position: "Преподаватель", academic_degree: "", academic_title: "" }]) {
    returning { id name }
  }
}
"""

INSERT_STUDENT = """
mutation Insert($id: Int!, $name: String!, $groupId: Int!) {
  insert_student(objects: [{ id: $id, name: $name, group_id: $groupId }]) { returning { id name } }
}
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Создание пользователя системы учёта посещаемости")
    parser.add_argument("--email", required=True, help="имя ящика (домен @%s подставится)" % EMAIL_DOMAIN)
    parser.add_argument("--role", default="ADMIN", choices=["ADMIN", "TEACHER", "STUDENT"])
    parser.add_argument("--name", default=None, help="ФИО профиля (преподавателя/студента)")
    parser.add_argument("--group-id", type=int, default=None, help="Группа для STUDENT")
    parser.add_argument("--teacher", action="store_true", help="Создать профиль преподавателя")
    parser.add_argument("--student", action="store_true", help="Создать профиль студента")
    parser.add_argument("--reset", action="store_true", help="Сбросить пароль существующего")
    args = parser.parse_args()

    email = full_email(args.email)
    password = getpass.getpass(f"Пароль для {email}: ")
    if len(password) < 8:
        raise SystemExit("Пароль короче 8 символов")
    if getpass.getpass("Повторите пароль: ") != password:
        raise SystemExit("Пароли не совпадают")

    existing = graphql(FIND, {"email": email})["app_user"]
    password_hash = hash_password(password)

    if existing:
        if not args.reset:
            raise SystemExit(f"Пользователь {email} уже существует (id={existing[0]['id']}); укажите --reset")
        user_id = existing[0]["id"]
        graphql(UPDATE, {"id": user_id, "hash": password_hash, "role": args.role})
        print(f"пароль и роль обновлены: {email} (id={user_id})")
    else:
        row = graphql(INSERT_USER, {"email": email, "hash": password_hash, "role": args.role})[
            "insert_app_user"
        ]["returning"][0]
        user_id = row["id"]
        print(f"создан: {email} (id={user_id}, роль {row['role']})")

    if args.teacher:
        name = args.name or email
        print("профиль преподавателя:", graphql(INSERT_TEACHER, {"id": user_id, "name": name}))
    if args.student:
        if not args.group_id:
            raise SystemExit("для STUDENT нужен --group-id")
        name = args.name or email
        print(
            "профиль студента:",
            graphql(INSERT_STUDENT, {"id": user_id, "name": name, "groupId": args.group_id}),
        )


if __name__ == "__main__":
    main()
