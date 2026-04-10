output "lambda_function_name" {
  value = aws_lambda_function.recado.function_name
}

output "session_bucket_name" {
  value = aws_s3_bucket.sessions.bucket
}
