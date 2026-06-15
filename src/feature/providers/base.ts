import { fetchModels } from '../models.js';
import type { ValidConfig } from '../../utils/config-types.js';

export type ProviderDef = {
	name: string;
	displayName: string;
	baseUrl: string;
	apiKeyFormat?: string;
	modelsFilter?: (models: any[]) => string[];
	defaultModels: string[];
	requiresApiKey: boolean;
	headers?: Record<string, string>;
	cacheModels?: boolean;
	isLocal?: boolean;
};

export class Provider {
	protected config: ValidConfig;
	protected def: ProviderDef;

	constructor(def: ProviderDef, config: ValidConfig) {
		this.def = def;
		this.config = config;
	}

	get name(): string {
		return this.def.name;
	}

	get displayName(): string {
		return this.def.displayName;
	}

	getDefinition(): ProviderDef {
		return this.def;
	}

	async setup(): Promise<[string, string][]> {
		const { text, password, isCancel } = await import('@clack/prompts');
		const updates: [string, string][] = [];

		if (this.def.requiresApiKey) {
			const currentKey = this.getApiKey();
			const apiKey = await password({
				message: currentKey
					? `Enter your API key (leave empty to keep current: ${currentKey.substring(
							0,
							4
					  )}****):`
					: 'Enter your API key:',
				validate: (value) => {
					if (!value && !currentKey) return 'API key is required';
					return;
				},
			});
			if (isCancel(apiKey)) {
				throw new Error('Setup cancelled');
			}
			if (apiKey) {
				updates.push(['OPENAI_API_KEY', apiKey as string]);
			}
		}

		if (this.name === 'ollama') {
			const currentEndpoint = this.getBaseUrl();
			const endpoint = await text({
				message: 'Enter Ollama endpoint (leave empty for default):',
				placeholder: currentEndpoint,
			});
			if (isCancel(endpoint)) {
				throw new Error('Setup cancelled');
			}
			if (endpoint && endpoint !== 'http://localhost:11434/v1') {
				updates.push(['OPENAI_BASE_URL', endpoint as string]);
			}
		}

		return updates;
	}

	async getModels(): Promise<{ models: string[]; error?: string }> {
		if (this.name === 'bedrock') {
			return { models: this.def.defaultModels };
		}

		const baseUrl = this.getBaseUrl();
		const apiKey = this.getApiKey() || '';
		const result = await fetchModels({
			baseUrl,
			apiKey,
			cacheModels: this.def.cacheModels,
		});
		if (result.error) return { models: [], error: result.error };

		const modelsArray = Array.isArray(result.models) ? result.models : [];
		let models: string[];
		if (this.def.modelsFilter) {
			models = this.def.modelsFilter(modelsArray);
		} else {
			// Fallback: just use model ids/names
			models = modelsArray.map((model) => model.id || model.name).filter(Boolean) as string[];
		}

		return { models };
	}

	getApiKey(): string | undefined {
		if (this.name === 'bedrock') {
			return process.env.AWS_BEARER_TOKEN_BEDROCK || this.config.OPENAI_API_KEY;
		}
		return this.def.requiresApiKey ? this.config.OPENAI_API_KEY : undefined;
	}

	getBaseUrl(): string {
		if (this.name === 'custom') {
			return this.config.OPENAI_BASE_URL || '';
		}
		return this.def.baseUrl;
	}

	getRegion(): string {
		return process.env.AWS_REGION || 'us-east-1';
	}

	getDefaultModel(): string {
		return this.def.defaultModels[0] || '';
	}

	getHighlightedModels(): string[] {
		return this.def.defaultModels;
	}

	getHeaders(): Record<string, string> | undefined {
		return this.def.headers;
	}

	validateConfig(): { valid: boolean; errors: string[] } {
		const errors: string[] = [];
		if (this.name === 'bedrock') {
			if (!this.getApiKey()) {
				errors.push('AWS bearer token is required. Set AWS_BEARER_TOKEN_BEDROCK or configure OPENAI_API_KEY.');
			}
		} else if (this.def.requiresApiKey && !this.getApiKey()) {
			errors.push(`${this.displayName} API key is required`);
		}
		if (this.name === 'custom' && !this.getBaseUrl()) {
			errors.push('Custom endpoint is required');
		}
		return { valid: errors.length === 0, errors };
	}
}
