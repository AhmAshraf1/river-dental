import { CategoriesSection } from '../../components/suppliers/CategoriesSection'
import { CoverageSection } from '../../components/suppliers/CoverageSection'
import { CTASection } from '../../components/suppliers/CTASection'
import { FeaturedSuppliers } from '../../components/suppliers/FeaturedSuppliers'
import { HeroSection } from '../../components/suppliers/HeroSection'
import { HowItWorks } from '../../components/suppliers/HowItWorks'
import { LoyaltySection } from '../../components/suppliers/LoyaltySection'
import { StatsSection } from '../../components/suppliers/StatsSection'
import { TestimonialsSection } from '../../components/suppliers/TestimonialsSection'

export default function Suppliers() {
  return (
    <>
      <HeroSection />
      <StatsSection />
      <CategoriesSection />
      <FeaturedSuppliers />
      <LoyaltySection />
      <HowItWorks />
      <CoverageSection />
      <TestimonialsSection />
      <CTASection />
    </>
  )
}