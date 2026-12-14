USE campus_gig_system;

ALTER TABLE applications
    ADD COLUMN message TEXT NULL,
    ADD CONSTRAINT uq_application_gig_student UNIQUE (gig_id, student_id);
