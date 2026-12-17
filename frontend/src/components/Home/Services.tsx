import { useEffect, useState } from 'react'
import { getPublicContent } from '../../api/content.api'

type Service = { number: string; icon: string; title: string; description: string }

const fetchServices = async (): Promise<Service[]> => {
  const content = await getPublicContent()
  if (content.errors?.about) throw new Error('Services are temporarily unavailable.')
  return content.about?.services ?? []
}

const Services = () => {
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void fetchServices()
      .then(setServices)
      .catch(() => setError("We couldn't load services right now. Please try again."))
      .finally(() => setLoading(false))
  }, [])

  const retryServices = () => {
    setLoading(true)
    setSlow(false)
    setError('')
    void fetchServices()
      .then(setServices)
      .catch(() => setError("We couldn't load services right now. Please try again."))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (!loading) return

    const timer = window.setTimeout(() => setSlow(true), 8000)
    return () => window.clearTimeout(timer)
  }, [loading])

  if (!loading && !error && services.length === 0) return null

  return (
    <section className="services-section" id="services">
      <div className="section-header">
        <p className="section-label">WHAT I DO</p>
        <h2>My <span>services.</span></h2>
      </div>
      {loading && services.length === 0 && (
        <p className="review-state" role="status" aria-live="polite">
          {slow ? 'The server is taking longer than usual to respond. Please wait a moment…' : 'Loading services…'}
        </p>
      )}
      {loading && services.length > 0 && (
        <p className="review-state" role="status" aria-live="polite">
          {slow ? 'Service updates are taking longer than usual…' : 'Updating services…'}
        </p>
      )}
      {error && (
        <div className="review-state">
          <p className="form-error" role="alert">{error}</p>
          <button className="contact-button" type="button" onClick={retryServices} disabled={loading}>
            {loading ? 'Retrying…' : 'Try again'}
          </button>
        </div>
      )}
      {services.length > 0 && (
        <div className="services-grid">
          {services.map((service) => (
            <article className="service-card" key={service.number}>
              <div className="service-card-top"><span className="service-icon" aria-hidden="true">{service.icon}</span><span className="service-number">{service.number}</span></div>
              <h3>{service.title}</h3><p>{service.description}</p><span className="service-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default Services
