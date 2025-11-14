export const ts_javascript = {
  languageId: "javascript",
  fileExtensions: [".js", ".jsx", ".mjs"],
  parserModule: "tree-sitter-javascript",
  queries: {
    functions:
      "(function_declaration name: (identifier) @func-name) (arrow_function) @arrow-func (method_definition name: (property_identifier) @method-name)",
    classes: "(class_declaration name: (identifier) @class-name)",
    variables:
      "(variable_declarator name: (identifier) @var-name) (lexical_declaration (variable_declarator name: (identifier) @let-name))",
    imports:
      "(import_statement source: (string) @import-path) (import_clause (identifier) @import-name)",
    comments: "(comment) @comment",
  },
};
export const ts_typescript = {
  languageId: "typescript",
  fileExtensions: [".ts", ".tsx"],
  parserModule: "tree-sitter-typescript",
  queries: {
    functions:
      "(function_declaration name: (identifier) @func-name) (method_definition name: (property_identifier) @method-name) (arrow_function)",
    classes:
      "(class_declaration name: (type_identifier) @class-name) (interface_declaration name: (type_identifier) @interface-name)",
    variables:
      "(variable_declarator name: (identifier) @var-name) (lexical_declaration (variable_declarator name: (identifier) @let-name))",
    imports: "(import_statement source: (string) @import-path)",
    comments: "(comment) @comment",
  },
};
export const ts_python = {
  languageId: "python",
  fileExtensions: [".py"],
  parserModule: "tree-sitter-python",
  queries: {
    functions:
      "(function_definition name: (identifier) @func-name) (async_function_definition name: (identifier) @async-func-name)",
    classes: "(class_definition name: (identifier) @class-name)",
    variables:
      "(assignment left: (identifier) @var-name) (augmented_assignment left: (identifier) @aug-var)",
    imports:
      "(import_statement name: (dotted_name) @import-name) (import_from_statement module_name: (dotted_name) @from-module)",
    comments: "(comment) @comment",
  },
};

export const ts_rust = {
  languageId: "rust",
  fileExtensions: [".rs"],
  parserModule: "tree-sitter-rust",
  queries: {
    functions:
      "(function_item name: (identifier) @func-name) (impl_item (function_item name: (identifier) @method-name))",
    classes:
      "(struct_item name: (type_identifier) @struct-name) (enum_item name: (type_identifier) @enum-name) (impl_item type: (type_identifier) @impl-type)",
    variables:
      "(let_declaration pattern: (identifier) @var-name) (const_item name: (identifier) @const-name)",
    imports: "(use_declaration argument: (scoped_identifier) @use-path)",
    comments: "(line_comment) @line-comment (block_comment) @block-comment",
  },
};
export const ts_golang = {
  languageId: "go",
  fileExtensions: [".go"],
  parserModule: "tree-sitter-go",
  queries: {
    functions:
      "(function_declaration name: (identifier) @func-name) (method_declaration name: (field_identifier) @method-name)",
    classes:
      "(type_declaration (type_spec name: (type_identifier) @type-name))",
    variables:
      "(var_declaration (var_spec name: (identifier) @var-name)) (short_var_declaration left: (expression_list (identifier) @short-var))",
    imports:
      "(import_declaration (import_spec path: (interpreted_string_literal) @import-path))",
    comments: "(comment) @comment",
  },
};
export const ts_java = {
  languageId: "java",
  fileExtensions: [".java"],
  parserModule: "tree-sitter-java",
  queries: {
    functions:
      "(method_declaration name: (identifier) @method-name) (constructor_declaration name: (identifier) @constructor-name)",
    classes:
      "(class_declaration name: (identifier) @class-name) (interface_declaration name: (identifier) @interface-name)",
    variables:
      "(variable_declarator name: (identifier) @var-name) (field_declaration declarator: (variable_declarator name: (identifier) @field-name))",
    imports: "(import_declaration (scoped_identifier) @import-name)",
    comments: "(line_comment) @line-comment (block_comment) @block-comment",
  },
};
export const ts_cpp = {
  languageId: "cpp",
  fileExtensions: [".cpp", ".cc", ".cxx", ".c", ".h", ".hpp"],
  parserModule: "tree-sitter-cpp",
  queries: {
    functions:
      "(function_definition declarator: (function_declarator declarator: (identifier) @func-name)) (declaration declarator: (function_declarator declarator: (identifier) @func-decl))",
    classes:
      "(class_specifier name: (type_identifier) @class-name) (struct_specifier name: (type_identifier) @struct-name)",
    variables:
      "(declaration declarator: (identifier) @var-name) (parameter_declaration declarator: (identifier) @param-name)",
    imports:
      "(preproc_include path: (string_literal) @include-path) (preproc_include path: (system_lib_string) @system-include)",
    comments: "(comment) @comment",
  },
};
export const ts_php = {
  languageId: "php",
  fileExtensions: [".php"],
  parserModule: "tree-sitter-php",
  queries: {
    functions:
      "(function_definition name: (name) @func-name) (method_declaration name: (name) @method-name)",
    classes:
      "(class_declaration name: (name) @class-name) (interface_declaration name: (name) @interface-name)",
    variables:
      "(variable_name) @var-name (property_declaration (property_element (variable_name) @property-name))",
    imports:
      "(namespace_use_declaration (namespace_use_clause (name) @use-name))",
    comments: "(comment) @comment",
  },
};
export const ts_ruby = {
  languageId: "ruby",
  fileExtensions: [".rb"],
  parserModule: "tree-sitter-ruby",
  queries: {
    functions:
      "(method name: (identifier) @method-name) (singleton_method name: (identifier) @singleton-method)",
    classes:
      "(class name: (constant) @class-name) (module name: (constant) @module-name)",
    variables:
      "(assignment left: (identifier) @var-name) (assignment left: (instance_variable) @instance-var)",
    imports:
      '(call method: (identifier) @require-method arguments: (argument_list (string) @require-path)) (#eq? @require-method "require")',
    comments: "(comment) @comment",
  },
};
