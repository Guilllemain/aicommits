import { ProviderDef } from './base.js';

export const BedrockProvider: ProviderDef = {
	name: 'bedrock',
	displayName: 'Amazon Bedrock',
	baseUrl: 'bedrock',
	defaultModels: [
		'anthropic.claude-haiku-4-5-20251001-v1:0',
		'anthropic.claude-sonnet-4-6',
	],
	requiresApiKey: false,
};
