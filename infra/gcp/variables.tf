variable "project_id" {
  type        = string
  description = "GCP project id"
}

variable "region" {
  type        = string
  description = "GCP region"
  default     = "us-central1"
}

variable "session_bucket_name" {
  type        = string
  description = "GCS bucket name for WhatsApp sessions"
}

variable "source_bucket" {
  type        = string
  description = "Bucket with function source archive"
}

variable "source_object" {
  type        = string
  description = "Object key for function source archive"
}

variable "timeout_seconds" {
  type        = number
  description = "Function timeout in seconds"
  default     = 540
}

variable "max_instances" {
  type        = number
  description = "Maximum function instances"
  default     = 2
}

variable "max_clients" {
  type        = number
  description = "Max clients in parallel per instance"
  default     = 2
}

variable "chrome_executable_path" {
  type        = string
  description = "Chrome executable path"
  default     = "/usr/bin/google-chrome"
}
