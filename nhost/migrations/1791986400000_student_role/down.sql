ALTER TABLE "user" DROP CONSTRAINT "user_role_check";
ALTER TABLE "user" ADD CONSTRAINT "user_role_check"
    CHECK ("role" IN ('ADMIN', 'TEACHER'));
