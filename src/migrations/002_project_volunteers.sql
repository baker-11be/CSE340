CREATE TABLE IF NOT EXISTS project_volunteers (
    user_id    INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    project_id INT NOT NULL REFERENCES service_projects(project_id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, project_id)
);
