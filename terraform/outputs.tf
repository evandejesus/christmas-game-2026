output "bucket_name" {
  description = "S3 bucket that stores the published game (must match the bucket in .github/workflows/deploy.yml)"
  value       = aws_s3_bucket.site.id
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID in front of the bucket"
  value       = aws_cloudfront_distribution.site.id
}

output "cloudfront_domain_name" {
  description = "CloudFront distribution domain name"
  value       = aws_cloudfront_distribution.site.domain_name
}

output "site_url" {
  description = "Public URL of the published site"
  value       = "https://${local.fqdn}"
}
