-- How much later a course begins than planned, or earlier when it is below zero.
-- It also moves the courses after it.
CREATE TABLE delays (
  course text PRIMARY KEY,
  minutes integer NOT NULL CHECK (minutes BETWEEN -30 AND 240)
);
