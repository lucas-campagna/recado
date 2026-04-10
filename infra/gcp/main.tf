terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

resource "google_storage_bucket" "sessions" {
  name                        = var.session_bucket_name
  location                    = var.region
  force_destroy               = false
  uniform_bucket_level_access = true
}

resource "google_service_account" "recado_function" {
  account_id   = "recado-function"
  display_name = "Recado Function"
}

resource "google_project_iam_member" "function_logs" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.recado_function.email}"
}

resource "google_storage_bucket_iam_member" "sessions_access" {
  bucket = google_storage_bucket.sessions.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.recado_function.email}"
}

resource "google_cloudfunctions2_function" "recado" {
  name     = "recado"
  location = var.region

  build_config {
    runtime     = "nodejs20"
    entry_point = "handler"

    source {
      storage_source {
        bucket = var.source_bucket
        object = var.source_object
      }
    }
  }

  service_config {
    available_memory      = "2Gi"
    timeout_seconds       = var.timeout_seconds
    max_instance_count    = var.max_instances
    service_account_email = google_service_account.recado_function.email
    environment_variables = {
      GCS_BUCKET_NAME         = google_storage_bucket.sessions.name
      MAX_CLIENTS             = tostring(var.max_clients)
      CHROME_EXECUTABLE_PATH  = var.chrome_executable_path
    }
  }
}
