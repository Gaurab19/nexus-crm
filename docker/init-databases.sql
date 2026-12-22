-- Separate databases so that tests can truncate tables without touching dev data.
CREATE DATABASE nexus_test;
CREATE DATABASE nexus_e2e;
