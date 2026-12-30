export type LandingTemplateId =
  | 'clinica-confianza'
  | 'sonrisa-familiar'
  | 'estetica-premium'

export type LandingSectionId =
  | 'hero'
  | 'trust'
  | 'services'
  | 'gallery'
  | 'team'
  | 'cases'
  | 'reviews'
  | 'location'
  | 'hours'
  | 'faq'
  | 'contact'

export interface LandingPalette {
  primary: string
  secondary: string
  accent: string
  background: string
  text: string
}

export interface LandingSectionConfig {
  id: LandingSectionId
  visible: boolean
}

export interface LandingHeroSlide {
  id: string
  imageAssetId: string
  alt: string
  caption: string
  isExample?: boolean
}

export interface LandingHero {
  logoAssetId: string
  clinicName: string
  valueProposition: string
  subtitle: string
  ctaLabel: string
  isExample?: boolean
  slides: LandingHeroSlide[]
}

export interface LandingServiceItem {
  id: string
  title: string
  description: string
  priceLabel: string
  duration: string
  imageAssetId: string
  isExample?: boolean
}

export interface LandingGalleryItem {
  id: string
  imageAssetId: string
  title: string
  caption: string
  isExample?: boolean
}

export interface LandingCertification {
  id: string
  title: string
  issuer: string
  year: string
  isExample?: boolean
}

export interface LandingTeamMember {
  id: string
  name: string
  role: string
  bio: string
  credentials: string
  imageAssetId: string
  isExample?: boolean
}

export interface LandingCaseItem {
  id: string
  title: string
  treatment: string
  description: string
  beforeAssetId: string
  afterAssetId: string
  patientConsentConfirmed: boolean
  isExample?: boolean
}

export interface LandingReviewItem {
  id: string
  authorName: string
  rating: number
  comment: string
  source: string
  isExample?: boolean
}

export interface LandingLocation {
  address: string
  city: string
  mapEmbedUrl: string
  googleMapsUrl: string
  isExample?: boolean
}

export interface LandingHourItem {
  day: string
  open: string
  close: string
  closed: boolean
}

export interface LandingContact {
  phone: string
  whatsappNumber: string
  whatsappMessage: string
  email: string
  instagramUrl: string
  facebookUrl: string
  tiktokUrl: string
  isExample?: boolean
}

export interface LandingFaqItem {
  id: string
  question: string
  answer: string
  isExample?: boolean
}

export interface LandingSeo {
  title: string
  description: string
  ogImageAssetId: string
}

export interface LandingContent {
  templateId: LandingTemplateId
  palette: LandingPalette
  sections: LandingSectionConfig[]
  hero: LandingHero
  services: LandingServiceItem[]
  gallery?: LandingGalleryItem[]
  certifications: LandingCertification[]
  team: LandingTeamMember[]
  cases: LandingCaseItem[]
  reviews: LandingReviewItem[]
  location: LandingLocation
  hours: LandingHourItem[]
  hoursIsExample?: boolean
  contact: LandingContact
  faq: LandingFaqItem[]
  seo: LandingSeo
}

export interface LandingAssetDto {
  publicId: string
  originalFilename: string
  contentType: string
  sizeBytes: number
  width: number | null
  height: number | null
  pendingDelete: boolean
  createdAt: string
}

export interface CaseConsentDto {
  caseId: string
  confirmed: boolean
  confirmedBy: number | null
  confirmedAt: string | null
  revokedAt: string | null
}

export interface LandingEditorResponse {
  slug: string
  status: 'DRAFT' | 'PUBLISHED'
  publicPath: string
  publishedAt: string | null
  updatedAt: string
  draft: LandingContent
  published: LandingContent | null
  consents: CaseConsentDto[]
  assets: LandingAssetDto[]
}

export interface PublicLandingResponse {
  slug: string
  redirectToSlug: string | null
  published: boolean
  publishedAt: string | null
  content: LandingContent | null
}

export interface LandingTemplateProps {
  content: LandingContent
  resolveImageUrl: (assetId: string) => string | undefined
  isPreview?: boolean
}
