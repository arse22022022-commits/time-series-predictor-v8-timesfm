/**
 * Backwards compatibility proxy:
 * Re-exports TemporalVaeEngine and associated types as HelmholtzEngine.
 * The application has transitioned to a Temporal Variational Autoencoder (Temporal VAE)
 * with variational regularization (ELBO, reparameterization trick z = mu + sigma * eps).
 */

export * from './temporalVae';
export { TemporalVaeEngine as HelmholtzEngine } from './temporalVae';
