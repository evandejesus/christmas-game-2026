variable "aws_profile" {
  description = "AWS CLI profile for the account that owns the Route53 zone"
  type        = string
  default     = "personal"
}

variable "aws_region" {
  description = "AWS region to create the S3 bucket in"
  type        = string
  default     = "us-east-1"
}

variable "domain_name" {
  description = "Root domain hosted in Route53 (e.g. evandejes.us)"
  type        = string
  default     = "evandejes.us"
}

variable "subdomain" {
  description = "Subdomain the game is published under"
  type        = string
  default     = "christmas"
}
