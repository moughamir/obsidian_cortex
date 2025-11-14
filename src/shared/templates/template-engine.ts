// ============================================================================
// Simple Template Engine for Knowledge Note Generation
// ============================================================================
import * as fs from 'fs/promises';

export interface TemplateData {
	[key: string]: any;
}

export class TemplateEngine {
	private static templateCache = new Map<string, string>();

	/**
	 * Load and process a template file with the given data
	 */
	static async processTemplate(templatePath: string, data: TemplateData): Promise<string> {
		// Load template (with caching)
		let template = this.templateCache.get(templatePath);
		if (!template) {
			template = await fs.readFile(templatePath, 'utf-8');
			this.templateCache.set(templatePath, template);
		}

		// Simple template processing - replace {{key}} with values
		let result = template;
		
		// Handle simple variable replacements
		for (const [key, value] of Object.entries(data)) {
			const placeholder = `{{${key}}}`;
			result = result.replace(new RegExp(placeholder, 'g'), String(value || ''));
		}

		// Handle conditional blocks {{#if condition}}...{{/if}}
		result = this.processConditionals(result, data);

		// Handle nested object properties like {{syntaxAnalysis.complexity}}
		result = this.processNestedProperties(result, data);

		// Handle any remaining unmatched variables by replacing them with empty strings
		result = result.replace(/\{\{[^}]+\}\}/g, '');

		return result;
	}

	/**
	 * Process conditional blocks in templates
	 */
	private static processConditionals(template: string, data: TemplateData): string {
		const conditionalRegex = /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
		
		return template.replace(conditionalRegex, (match, condition, content) => {
			const conditionValue = data[condition];
			// Handle arrays: empty arrays are falsy, non-empty arrays are truthy
			if (Array.isArray(conditionValue)) {
				return conditionValue.length > 0 ? content : '';
			}
			// Handle other values with default JavaScript truthiness
			return conditionValue ? content : '';
		});
	}

	/**
	 * Process nested property access like {{object.property}}
	 */
	private static processNestedProperties(template: string, data: TemplateData): string {
		const nestedRegex = /\{\{(\w+\.\w+(?:\.\w+)*)\}\}/g;
		
		return template.replace(nestedRegex, (match, propertyPath) => {
			const value = this.getNestedProperty(data, propertyPath);
			return String(value || '');
		});
	}

	/**
	 * Get nested property value from object using dot notation
	 */
	private static getNestedProperty(obj: any, path: string): any {
		return path.split('.').reduce((current, prop) => current?.[prop], obj);
	}

	/**
	 * Clear template cache (useful for development)
	 */
	static clearCache(): void {
		this.templateCache.clear();
	}

	/**
	 * Get cache statistics
	 */
	static getCacheStats(): { size: number, entries: string[] } {
		return {
			size: this.templateCache.size,
			entries: Array.from(this.templateCache.keys())
		};
	}
}
