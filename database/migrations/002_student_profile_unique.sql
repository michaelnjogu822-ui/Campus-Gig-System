USE campus_gig_system;

ALTER TABLE student_profiles
    ADD CONSTRAINT uq_student_profile_user UNIQUE (user_id);
