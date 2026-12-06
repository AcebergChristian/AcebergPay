CREATE DATABASE IF NOT EXISTS tidal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tidal;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone         VARCHAR(20)  NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  hue           SMALLINT     NOT NULL DEFAULT 200,
  name          VARCHAR(40)  NOT NULL DEFAULT '',
  title         VARCHAR(60)  NOT NULL DEFAULT '',
  company       VARCHAR(60)  NOT NULL DEFAULT '',
  bio           VARCHAR(200) NOT NULL DEFAULT '',
  avatar_url    VARCHAR(255) NOT NULL DEFAULT '',
  tag_id        INT UNSIGNED NULL,
  sub_tags      JSON         NULL,
  visibility    ENUM('public','private') NOT NULL DEFAULT 'private',
  source        VARCHAR(16)  NOT NULL DEFAULT 'demo',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_vis (visibility),
  KEY idx_tag (tag_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tags (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(40)  NOT NULL,
  parent_id INT UNSIGNED NULL,
  sort      INT          NOT NULL DEFAULT 0,
  KEY idx_parent (parent_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS links (
  id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  kind    VARCHAR(20)  NOT NULL DEFAULT 'site',
  label   VARCHAR(40)  NOT NULL DEFAULT '',
  url     VARCHAR(255) NOT NULL,
  sort    INT          NOT NULL DEFAULT 0,
  KEY idx_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS connections (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  from_user_id INT UNSIGNED NOT NULL,
  to_user_id   INT UNSIGNED NOT NULL,
  note         VARCHAR(40) NOT NULL DEFAULT '',
  created_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_pair (from_user_id, to_user_id),
  KEY idx_to (to_user_id)
) ENGINE=InnoDB;