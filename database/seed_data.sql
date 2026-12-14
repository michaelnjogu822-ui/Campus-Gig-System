USE campus_gig_system;
INSERT INTO users (username, email, password_hash, phone, role) VALUES
('john_doe', 'john.doe@gmail.com', 'hashed_password_1', '0712345678', 'student'),
('jane_smith', 'jane.smith@gmail.com', 'hashed_password_2', '0798765432', 'student'),
('Glen_Kimathi', 'glen.kimathi@gmail.com', 'hashed_password_3', '0726125421', 'employer'),
('Michael_Njogu', 'michael.njogu@gmail.com', 'hashed_password_4', '0734567890', 'admin'),
('lydiah Nyawira', 'lydiah.nyawira@gmail.com', 'hashed_password_5', '0745678901', 'student'),
('Martin Wanjohi', 'martin.wanjohi@gmail.com', 'hashed_password_6', '0756789012', 'employer'),
('Alice Wambui', 'alice.wambui@gmail.com', 'hashed_password_7', '0767890123', 'student');

INSERT INTO student_profiles (user_id, full_name, major, year_of_study, resume_link) VALUES
(1, 'John Doe', 'Computer Science', 2, 'http://example.com/resume/john_doe.pdf'),
(2, 'Jane Smith', 'Business Administration', 3, 'http://example.com/resume/jane_smith.pdf'),
(5, 'Lydiah Nyawira', 'Information Technology', 1, 'http://example.com/resume/lydiah_nyawira.pdf'),
(7, 'Alice Wambui', 'Graphic Design', 4, 'http://example.com/resume/alice_wambui.pdf');

INSERT INTO gig_categories (category_name, description) VALUES
('Tutoring', 'Providing academic assistance to students in various subjects.'),
('Event Management', 'Organizing and managing events for clients.'),
('Freelance Writing', 'Creating written content for blogs, websites, and publications.'),
('Graphic Design', 'Designing visual content for digital and print media.'),
('Web Development', 'Building and maintaining websites and web applications.');

INSERT INTO gigs (employer_id, category_id, title, description, location, pay) VALUES
(3, 1, 'Math Tutoring', 'Looking for a student to tutor high school students in mathematics.', 'Nairobi', 500.00),
(6, 2, 'Event Coordinator', 'Seeking an experienced event coordinator for a corporate event.', 'Nairobi', 1500.00),
(3, 3, 'Content Writer', 'Need a freelance writer to create blog posts on technology topics.', 'Remote', 300.00),
(6, 4, 'Graphic Designer', 'Looking for a graphic designer to create marketing materials.', 'Nairobi', 800.00),
(3, 5, 'Web Developer', 'Seeking a web developer to build a small business website.', 'Remote', 1200.00);

INSERT INTO applications (gig_id, student_id, status) VALUES
(1, 1, 'pending'),
(1, 2, 'accepted'),
(2, 5, 'pending'),
(3, 7, 'rejected'),
(4, 1, 'accepted'),
(5, 2, 'pending');

INSERT INTO reviews (gig_id, student_id, rating, comment) VALUES
(1, 1, 5, 'Great tutoring experience!'),
(2, 5, 4, 'Good event coordination skills.'),
(3, 7, 3, 'Average content writing.'),
(4, 1, 5, 'Excellent graphic design work!'),
(5, 2, 4, 'Good web development skills.');

INSERT INTO contracts (gig_id, student_id, employer_id, start_date, end_date, status) VALUES
(1, 1, 3, '2024-01-15', '2024-02-15', 'active'),
(2, 5, 6, '2024-02-01', '2024-03-01', 'completed'),
(3, 7, 3, '2024-03-10', '2024-04-10', 'terminated'),
(4, 1, 6, '2024-04-05', '2024-05-05', 'active'),
(5, 2, 3, '2024-05-20', '2024-06-20', 'pending');