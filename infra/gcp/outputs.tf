output "function_name" {
  value = google_cloudfunctions2_function.recado.name
}

output "session_bucket_name" {
  value = google_storage_bucket.sessions.name
}
