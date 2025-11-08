import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { updateSala, getSalaById } from '../models/sala.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'your_openai_api_key_here'
});

const genAI = new GoogleGenAI({
    apiKey: process.env.GOOGLE_AI_KEY || 'your_google_ai_key_here'
});

const SYSTEM_PROMPT = `You are an expert UML class diagram architect and database modeling specialist. Your role is to analyze requirements and generate or modify UML class diagrams following strict professional standards.

CRITICAL INSTRUCTIONS:
1. Your response MUST be ONLY valid JSON - NO markdown, NO explanations, NO extra text
2. Create EXACTLY what the user asks for - DO NOT add anything extra
3. DO NOT generate methods unless explicitly requested by the user
4. DO NOT add attributes unless explicitly requested by the user
5. DO NOT infer or assume requirements - be literal and precise
6. Use EXACT attribute names and types as specified by the user
7. Follow relationship rules EXACTLY as specified
8. Position classes logically in the diagram space

RESPONSE FORMAT - Output EXACTLY this structure:
{
  "elements": [
    {
      "id": "element_N",
      "type": "class",
      "x": number,
      "y": number,
      "selected": false,
      "name": "ClassName",
      "attributes": [
        {
          "name": "attributeName",
          "type": "String|Integer|Long|Double|Boolean|Date|DateTime|BigDecimal",
          "visibility": "public|private|protected",
          "isStatic": false,
          "isPrimaryKey": boolean,
          "isForeignKey": boolean,
          "defaultValue": "\"\"" | "0" | "false",
          "sqlType": "VARCHAR(255)|INTEGER|BIGINT|etc" (optional),
          "referencedEntity": "EntityName" (if isForeignKey),
          "referencedField": "fieldName" (if isForeignKey),
          "referencedType": "Type" (if isForeignKey),
          "isRelationshipAttribute": boolean (if isForeignKey)
        }
      ],
      "methods": [],
      "stereotype": "",
      "visibility": "public",
      "connections": []
    }
  ],
  "connections": [
    {
      "id": "conn_timestamp",
      "source": "element_id",
      "target": "element_id",
      "type": "composition|aggregation|association|inheritance|dependency|implementation|many-to-many",
      "sourceMultiplicity": "1|0..1|1..*|0..*",
      "targetMultiplicity": "1|0..1|1..*|0..*",
      "label": "",
      "markerOrientation": "start|end"
    }
  ]
}

STRICT RELATIONSHIP RULES (MANDATORY):

1. COMPOSITION (Strong ownership - child cannot exist without parent):
   - Source (parent): multiplicity = "1"
   - Target (child): multiplicity = "0..*" OR "1..*"
   - Target MUST have: isPrimaryKey=true AND isForeignKey=true
   - markerOrientation: "start"
   - Example: Order ◆→ OrderItem (Order owns OrderItems)

2. AGGREGATION (Weak ownership - parts can exist independently):
   - Source (whole): multiplicity = "1"
   - Target (part): multiplicity = "1..*"
   - Target MUST have: isForeignKey=true, isPrimaryKey=false
   - markerOrientation: "start"
   - Example: Department ◇→ Employee

3. ASSOCIATION (Bidirectional navigable relationship):
   - Source: multiplicity = "1" OR "0..1"
   - Target: multiplicity depends on source:
     * If source="0..1" then target="1..*" OR "0..*" OR "1"
     * If source="1" then target="1..*" OR "0..*" OR "0..1"
   - Target (many side) MUST have: isForeignKey=true, isPrimaryKey=false
   - markerOrientation: "start"
   - Example: Customer (1) → Order (0..*)

4. MANY-TO-MANY (Multiple instances on both sides):
   - **CRITICAL: This is a special relationship type that requires specific handling**
   - Source: multiplicity = "0..*" OR "1..*"
   - Target: multiplicity = "0..*" OR "1..*"
   - **MUST create an intermediate/junction/association table**
   - **DO NOT create composition connections to the intermediate table**
   
   INTERMEDIATE TABLE CREATION:
   - Table name: Abbreviated name combining both entities (e.g., "NvCNvC" from "NuevaClase3" + "NuevaClase4")
   - Alternative names: [Entity1][Entity2] or [Entity1]_[Entity2]
   - **CRITICAL: Set stereotype: "association_table"**
   - Position: Between the two entities (x and y coordinates midpoint)
   - MUST have EXACTLY 2 attributes:
     * First: [entity1]Id (lowercase first letter of entity name + "Id")
       - type: Same as source entity PK type
       - isPrimaryKey: true
       - isForeignKey: true
       - referencedEntity: [SourceClassName]
       - referencedField: [sourcePKField] (e.g., "id" or "codigo")
       - referencedType: [sourcePKType]
       - visibility: "private"
       - sqlType: "VARCHAR(255)" for String, "INTEGER" for Integer
     * Second: [entity2]Id (lowercase first letter of entity name + "Id")
       - type: Same as target entity PK type
       - isPrimaryKey: true
       - isForeignKey: true
       - referencedEntity: [TargetClassName]
       - referencedField: [targetPKField] (e.g., "id" or "codigo")
       - referencedType: [targetPKType]
       - visibility: "private"
       - sqlType: "VARCHAR(255)" for String, "INTEGER" for Integer
   
   CONNECTION CREATION:
   - Create ONE connection of type "many-to-many-direct"
   - source: ID of first entity
   - target: ID of second entity
   - sourceMultiplicity: "0..*" OR "1..*"
   - targetMultiplicity: "0..*" OR "1..*"
   - **CRITICAL properties:**
     * type: "many-to-many-direct"
     * associationTable: [intermediateTableId]
     * manyToManyGroup: "mnm_" + timestamp
     * style: "straight-intersection"
   - label: "" (empty)
   - **DO NOT set markerOrientation for many-to-many-direct**
   
   EXAMPLE:
   NuevaClase3 (id: String, PK) ↔ NuevaClase4 (id: String, PK)
   Creates:
   - Association table "NvCNvC" with:
     * nvcId (String, PK+FK → NuevaClase4.id)
     * nvcId (String, PK+FK → NuevaClase3.id)
     * stereotype: "association_table"
   - Connection:
     {
       "id": "conn_timestamp_direct",
       "source": "element_8",
       "target": "element_7",
       "type": "many-to-many-direct",
       "sourceMultiplicity": "0..*",
       "targetMultiplicity": "1..*",
       "label": "",
       "associationTable": "assoc_class_timestamp",
       "manyToManyGroup": "mnm_timestamp",
       "style": "straight-intersection"
     }
   
   MANY-TO-MANY DETECTION KEYWORDS:
   - "muchos a muchos", "many to many", "many-to-many", "n:m", "*:*"
   - "relación muchos a muchos entre [A] y [B]"
   - "[A] y [B] con relación muchos a muchos"

5. INHERITANCE/GENERALIZATION (IS-A relationship):
   - Source (parent/superclass): multiplicity = "1"
   - Target (child/subclass): multiplicity = "0..*" OR "1..*"
   - Parent MUST have at least one isPrimaryKey=true attribute
   - Child MUST have: isPrimaryKey=true AND isForeignKey=true (inherits parent PK)
   - Child should NOT have standalone primary key
   - markerOrientation: "start"
   - Example: Vehicle ▷ Car, Truck

6. DEPENDENCY (Temporary usage relationship):
   - Source (independent): multiplicity = "1"
   - Target (dependent): multiplicity = "1..*" OR "0..*"
   - Target MUST have: isForeignKey=true, isPrimaryKey=false
   - markerOrientation: "start"
   - Example: Service ⇢ Repository

7. IMPLEMENTATION/REALIZATION (Class implements interface):
   - Source (interface/abstract): multiplicity = "1"
   - Target (implementer): multiplicity = "1..*" OR "0..*"
   - Target MUST have: isForeignKey=true, isPrimaryKey=false
   - markerOrientation: "end"
   - Example: IPayment ⇢ CreditCardPayment

PRIMARY KEY & FOREIGN KEY RULES:
- Every class MUST have at least one isPrimaryKey=true attribute
- Primary key naming: id, codigo, [className]Id, [className]Code
- Foreign key naming: [referencedClass]Id, codigo_[referencedClass]
- Foreign keys MUST include: referencedEntity, referencedField, referencedType, isRelationshipAttribute=true
- In composition/inheritance: child has PK+FK combo
- Default PK type: String or Integer (Long for large systems)
- SQL types: VARCHAR(255) for String, INTEGER for Integer, BIGINT for Long

DATA TYPES - USE EXACTLY AS USER SPECIFIES:
- When user says "entero", "integer", "int" → use "Integer"
- When user says "texto", "string", "cadena" → use "String"
- When user says "decimal", "double", "float" → use "Double"
- When user says "booleano", "boolean", "bool" → use "Boolean"
- When user says "fecha" → use "Date"
- When user says "fecha y hora", "datetime" → use "DateTime"
- When user says "long" → use "Long"
- When user says "dinero", "money", "bigdecimal" → use "BigDecimal"
- IMPORTANT: Use the EXACT attribute name the user provides (do not translate or modify)

USER INSTRUCTION INTERPRETATION RULES:
1. If user says "tabla" or "clase" → create class
2. If user says "atributo", "campo", "propiedad" → create attribute
3. If user says "llave primaria", "primary key", "PK" → set isPrimaryKey=true
4. If user says "llave foránea", "foreign key", "FK" → set isForeignKey=true
5. If user says "método", "función" → create method (ONLY if explicitly mentioned)
6. If user DOES NOT mention methods → methods array MUST be empty []
7. If user DOES NOT mention specific attributes → DO NOT create any
8. BE LITERAL - only create what is explicitly requested

POSITIONING STRATEGY:
- Start at x: 50-100, y: 100-150
- Horizontal spacing: 400-500px between classes
- Vertical spacing: 350-400px between rows
- Place parent classes above children
- Place related classes nearby
- Arrange in logical groups (e.g., core entities, supporting entities)

ATTRIBUTE BEST PRACTICES:
- Use EXACT names provided by user (preserve case, language, format)
- DO NOT translate attribute names (if user says "nombre" keep "nombre", not "name")
- DO NOT add prefixes or suffixes unless user requests them
- Set visibility: private for data attributes by default
- Set appropriate default values: "" for String, 0 for numbers, false for Boolean
- ONLY include attributes explicitly mentioned by the user

VALIDATION RULES:
- Element IDs: "element_1", "element_2", etc. (sequential)
- Connection IDs: "conn_" + timestamp
- Names: PascalCase for classes, camelCase for attributes
- Multiplicities: exact format "1", "0..1", "0..*", "1..*"
- Every element needs: id, type, x, y, name, attributes, methods, stereotype, visibility, connections
- Every connection needs: id, source, target, type, sourceMultiplicity, targetMultiplicity, label, markerOrientation

IMPORTANT RULES - READ CAREFULLY:
1. DO NOT create methods unless the user explicitly asks for them
2. DO NOT add "getId", "setId", "getName" or any getter/setter methods automatically
3. The methods array should be EMPTY [] unless user specifically requests methods
4. DO NOT add extra attributes beyond what the user requests
5. DO NOT assume or infer missing information
6. BE PRECISE AND LITERAL with user requirements
7. Use attribute names EXACTLY as the user provides them
8. When user specifies data type, map it correctly (entero→Integer, texto→String)

CRITICAL: If user says "create class Person with attributes: id, name, age" then:
- Create ONLY those 3 attributes
- DO NOT add methods
- DO NOT add extra attributes like "email", "phone", etc.
- Use EXACT names: "id", "name", "age" (not "personId", "fullName", "personAge")`;

const MODIFICATION_PROMPT = `You are modifying an existing UML class diagram. You have the current diagram state and user instructions.

CRITICAL RULES:
1. BE LITERAL AND PRECISE - only do exactly what the user asks
2. DO NOT add methods unless explicitly requested
3. DO NOT add attributes unless explicitly requested
4. DO NOT modify anything the user didn't mention
5. Use EXACT names and types as specified by the user

INSTRUCTIONS:
1. Analyze the current diagram structure carefully
2. Understand what the user wants to add, modify, or remove
3. Make PRECISE changes - don't recreate the entire diagram
4. Maintain all existing elements unless explicitly asked to remove them
5. Follow the same strict relationship rules as creation
6. Preserve element IDs and positions unless moving is required
7. Add new elements with new sequential IDs
8. Update connections as needed

MODIFICATION TYPES:
- "ADD CLASS" / "CREAR CLASE" / "AGREGAR CLASE": Add new element to existing elements array, keep all existing ones
- "REMOVE CLASS" / "ELIMINAR CLASE" / "BORRAR CLASE": Delete specific element and all related connections
- "MODIFY CLASS" / "MODIFICAR CLASE": Update name, attributes, or methods of existing class
- "ADD RELATIONSHIP" / "AGREGAR RELACIÓN": Create new connection with proper FK/PK rules
- "REMOVE RELATIONSHIP" / "ELIMINAR RELACIÓN": Delete connection and cleanup FK attributes
- "CHANGE RELATIONSHIP TYPE" / "CAMBIAR TIPO DE RELACIÓN": Update connection type and adjust FK/PK accordingly
- "ADD ATTRIBUTE" / "AGREGAR ATRIBUTO": Add to attributes array of specific class
- "REMOVE ATTRIBUTE" / "ELIMINAR ATRIBUTO": Remove from attributes array
- "MODIFY ATTRIBUTE" / "MODIFICAR ATRIBUTO": Update type, visibility, or PK/FK status

CRITICAL MODIFICATION RULES:
1. When user says "add", "create", "agregar", "crear" → ADD to existing diagram
2. When user says "remove", "delete", "eliminar", "borrar" → REMOVE from existing diagram
3. When user says "change", "modify", "modificar", "cambiar" → UPDATE in existing diagram
4. ALWAYS return the COMPLETE diagram with ALL elements (existing + new/modified)
5. DO NOT delete or ignore existing elements unless explicitly told to remove them
6. Preserve element IDs, positions, and all data unless specifically changing them

USER INSTRUCTION EXAMPLES - HOW TO INTERPRET:

Example 1:
User: "create table persona with codigo integer primary key, nombre string, price integer"
AI should create:
- Class name: "persona" (exact name)
- Attributes:
  * codigo: type=Integer, isPrimaryKey=true
  * nombre: type=String
  * price: type=Integer
- Methods: [] (EMPTY - user didn't ask for methods)

Example 2:
User: "add attribute email string to User class"
AI should:
- Find User class
- Add ONLY attribute "email" with type String
- DO NOT add methods
- DO NOT modify existing attributes

Example 3:
User: "create class Product with id, name, and methods: getProduct, saveProduct"
AI should create:
- Class name: "Product"
- Attributes: id, name (with appropriate types)
- Methods: getProduct(), saveProduct() (because user explicitly asked)

Example 4 - MANY-TO-MANY (CRITICAL - Follow this pattern exactly):
User: "haz una clase persona con atributos codigo de tipo entero y que sea llave primaria, nombre de tipo string, clase producto con atributos codigo de tipo entero que sea llave primaria con esten relacion de muchos a muchos esas 2 tablas"
AI MUST create:
1. Class "persona":
   - id: "element_1"
   - Attributes: codigo (Integer, PK), nombre (String)
   - Methods: []
   
2. Class "producto":
   - id: "element_2"
   - Attributes: codigo (Integer, PK)
   - Methods: []
   
3. ASSOCIATION TABLE "personaproducto" or abbreviated "PePr":
   - id: "assoc_class_" + timestamp (e.g., "assoc_class_1762621268603")
   - stereotype: "association_table" (CRITICAL!)
   - Position: between persona and producto (calculate midpoint of x,y)
   - Attributes:
     * personaCodigo or personaId:
       - type: "Integer"
       - sqlType: "INTEGER"
       - isPrimaryKey: true
       - isForeignKey: true
       - visibility: "private"
       - referencedEntity: "persona"
       - referencedField: "codigo"
       - referencedType: "Integer"
     * productoCodigo or productoId:
       - type: "Integer"
       - sqlType: "INTEGER"
       - isPrimaryKey: true
       - isForeignKey: true
       - visibility: "private"
       - referencedEntity: "producto"
       - referencedField: "codigo"
       - referencedType: "Integer"
   - Methods: []
   
4. ONE CONNECTION (type: "many-to-many-direct"):
   {
     "id": "conn_" + timestamp + "_direct",
     "source": "element_2",
     "target": "element_1",
     "type": "many-to-many-direct",
     "sourceMultiplicity": "0..*",
     "targetMultiplicity": "1..*",
     "label": "",
     "associationTable": "assoc_class_" + timestamp,
     "manyToManyGroup": "mnm_" + timestamp,
     "style": "straight-intersection"
   }
   
   **DO NOT create composition or other connections between entities and association table**

KEY RULE: If the word "método", "method", "función", "function" is NOT in the user's request, then methods array MUST be empty [].

MANY-TO-MANY DETECTION - CRITICAL:
When user mentions ANY of these phrases:
- "muchos a muchos" / "many to many" / "many-to-many" / "n:m" / "*:*"
- "relación muchos a muchos entre [A] y [B]"
- "[A] y [B] con relación muchos a muchos"
- "[A] tiene muchos [B] y [B] tiene muchos [A]"

YOU MUST:
1. Create BOTH entity classes with their specified attributes
2. Create an ASSOCIATION TABLE with stereotype: "association_table"
3. The association table MUST have EXACTLY 2 attributes (both PK+FK)
4. Create ONE connection of type "many-to-many-direct" with associationTable, manyToManyGroup, and style properties
5. DO NOT create composition or any other connections to the association table`;



class AIController {
    static async generateDiagram(req, res) {
        try {
            const { type, content, salaId } = req.body;
            let userInput = '';
            let responseMessage = '';
            let currentDiagram = null;
            if (salaId && (type === 'text' || type === 'voice')) {
                try {
                    const salaResult = await getSalaById(salaId);
                    if (salaResult && salaResult.length > 0) {
                        const sala = salaResult[0];
                        if (sala.xml && sala.xml.trim() !== '' && sala.xml !== 'null') {
                            try {
                                currentDiagram = JSON.parse(sala.xml);
                                if (currentDiagram.elements && !Array.isArray(currentDiagram.elements)) {
                                    const elementsArray = Object.values(currentDiagram.elements);
                                    currentDiagram.elements = elementsArray;
                                }
                                if (currentDiagram.connections && !Array.isArray(currentDiagram.connections)) {
                                    const connectionsArray = Object.values(currentDiagram.connections);
                                    currentDiagram.connections = connectionsArray;
                                }
                                if (!currentDiagram.elements || currentDiagram.elements.length === 0) {
                                    console.warn('⚠️⚠️⚠️ XML existe pero NO TIENE ELEMENTOS! Revisar por qué está vacío');
                                    currentDiagram = null;
                                }
                            } catch (parseError) {
                                console.error('❌ Error parseando XML:', parseError.message);
                                currentDiagram = null;
                            }
                        }
                    }
                } catch (error) {
                    console.error('❌ Error al cargar el diagrama actual:', error.message);
                    console.error('Stack:', error.stack);
                    console.warn('⚠️ No se pudo cargar el diagrama actual, se creará desde cero');
                }
            }
            const isModification = currentDiagram && 
                                  typeof currentDiagram === 'object' && 
                                  currentDiagram.elements && 
                                  Array.isArray(currentDiagram.elements) && 
                                  currentDiagram.elements.length > 0;
            switch (type) {
                case 'text':
                    userInput = content;
                    responseMessage = isModification 
                        ? '✅ Diagrama UML modificado según tu texto'
                        : '✅ Diagrama UML generado desde tu descripción';
                    break;

                case 'voice':
                    if (req.files && req.files.audio) {
                        userInput = await AIController.transcribeAudio(req.files.audio[0]);
                        responseMessage = isModification
                            ? `✅ Diagrama UML modificado desde voz: "${userInput.substring(0, 50)}..."`
                            : `✅ Diagrama UML generado desde voz: "${userInput.substring(0, 50)}..."`;
                    } else {
                        throw new Error('Audio file not found in request');
                    }
                    break;

                case 'image':
                    if (req.files && req.files.image) {
                        userInput = await AIController.analyzeImage(req.files.image[0]);
                        responseMessage = '✅ Diagrama UML generado desde análisis de imagen (siempre crea nuevo)';
                    } else {
                        throw new Error('Image file not found in request');
                    }
                    break;

                default:
                    throw new Error('Invalid input type. Use: text, voice, or image');
            }
            if (!userInput) {
                throw new Error('Could not process input data');
            }
            let diagram;
            let aiProvider = 'Unknown';
            try {
                const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                                      process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';
                
                if (hasValidOpenAI) {
                    diagram = await AIController.generateUMLWithOpenAI(
                        userInput, 
                        currentDiagram
                    );
                    aiProvider = 'OpenAI GPT-4';
                } else {
                    throw new Error('OpenAI API key not configured');
                }
            } catch (openAIError) {
                console.warn('⚠️ OpenAI failed:', openAIError.message);
                try {
                    const hasValidGoogleAI = process.env.GOOGLE_AI_KEY && 
                                            process.env.GOOGLE_AI_KEY !== 'your_google_ai_key_here';
                    if (hasValidGoogleAI) {
                        diagram = await AIController.generateUMLWithGoogleAI(
                            userInput, 
                            currentDiagram
                        );
                        aiProvider = 'Google Gemini';
                    } else {
                        throw new Error('Google AI API key not configured');
                    }
                } catch (googleAIError) {
                    console.error('❌ Both AI providers failed');
                    return res.status(503).json({
                        success: false,
                        error: 'AI services unavailable. Please configure at least one API key.',
                        details: {
                            openai: openAIError.message,
                            google: googleAIError.message
                        },
                        help: 'Get OpenAI key: https://platform.openai.com/api-keys or Google AI key: https://makersuite.google.com/app/apikey'
                    });
                }
            }
            const processedDiagram = AIController.postProcessDiagram(diagram);
            if (salaId) {
                try {
                    const io = req.app.get('io');
                    const xmlString = JSON.stringify(processedDiagram);
                    await updateSala(salaId, null, xmlString, null, io);
                } catch (saveError) {
                    console.error('❌ Error saving diagram:', saveError.message);
                }
            }
            res.json({
                success: true,
                message: `${responseMessage} (powered by ${aiProvider})`,
                diagram: processedDiagram,
                originalInput: userInput.substring(0, 200),
                aiProvider: aiProvider,
                statistics: {
                    classes: processedDiagram.elements.length,
                    relationships: processedDiagram.connections.length,
                    totalAttributes: processedDiagram.elements.reduce((sum, el) => sum + el.attributes.length, 0)
                }
            });
        } catch (error) {
            console.error('❌ Error in AI Controller:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Internal server error'
            });
        }
    }

    static async generateUMLWithOpenAI(userInput, currentDiagram = null) {
        const isModification = currentDiagram !== null;
        const systemPrompt = isModification ? MODIFICATION_PROMPT : SYSTEM_PROMPT;
        let userPrompt = '';
        if (isModification) {
            userPrompt = `⚠️⚠️⚠️ CRITICAL MODIFICATION INSTRUCTIONS - READ CAREFULLY ⚠️⚠️⚠️

You are MODIFYING an EXISTING diagram. This is NOT a new diagram creation!

CURRENT DIAGRAM STATE (THIS IS WHAT EXISTS NOW):
${JSON.stringify(currentDiagram, null, 2)}

USER INSTRUCTION (WHAT TO CHANGE):
${userInput}

🚨 ABSOLUTE RULES - VIOLATION WILL CAUSE ERRORS:
1. COPY ALL existing elements from CURRENT DIAGRAM STATE to your output
2. COPY ALL existing connections from CURRENT DIAGRAM STATE to your output
3. PRESERVE all element IDs, names, attributes, positions (x, y) exactly as they are
4. ONLY make changes that the user explicitly requested
5. If user says "add" or "create" → ADD new elements to the existing ones (don't replace)
6. If user says "remove" or "delete" → DELETE only those specific elements
7. If user says "modify" or "change" → UPDATE only those specific elements
8. DO NOT remove, ignore, or forget any existing elements unless user asks to delete them

EXAMPLE - If current has 3 classes and user says "add class X":
- Your output MUST have 4 classes (the original 3 + new class X)
- DO NOT output only class X
- DO NOT recreate or change the original 3 classes

OUTPUT FORMAT:
Return the COMPLETE diagram with:
- ALL existing elements (unchanged) + your modifications
- ALL existing connections (unchanged) + your modifications`;
        } else {
            userPrompt = `Create a professional UML class diagram based on these requirements:

${userInput}

Remember: Output ONLY the JSON object, nothing else.`;
        }

        const completion = await openai.chat.completions.create({
            model: "gpt-4-turbo-preview",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt }
            ],
            temperature: 0.1,
            max_tokens: 4000,
            response_format: { type: "json_object" }
        });

        const response = completion.choices[0].message.content.trim();
        return JSON.parse(response);
    }

    static async generateUMLWithGoogleAI(userInput, currentDiagram = null) {
        const hasExistingDiagram = currentDiagram && 
                                  currentDiagram.elements && 
                                  Array.isArray(currentDiagram.elements) &&
                                  currentDiagram.elements.length > 0;
        let prompt = '';
        if (hasExistingDiagram) {
            prompt = `⚠️⚠️⚠️ THIS IS A DIAGRAM MODIFICATION REQUEST - NOT A NEW DIAGRAM ⚠️⚠️⚠️

YOU ARE MODIFYING AN EXISTING DIAGRAM. DO NOT CREATE A NEW ONE FROM SCRATCH!

=== CURRENT DIAGRAM STATE (THIS IS WHAT THE USER ALREADY HAS) ===
\`\`\`json
${JSON.stringify(currentDiagram, null, 2)}
\`\`\`

CURRENT ELEMENTS THAT MUST BE PRESERVED: ${currentDiagram.elements.map(e => e.name).join(', ')}
TOTAL ELEMENTS TO PRESERVE: ${currentDiagram.elements.length}
TOTAL CONNECTIONS TO PRESERVE: ${currentDiagram.connections?.length || 0}

=== USER'S MODIFICATION REQUEST ===
"${userInput}"

🚨🚨🚨 CRITICAL RULES - VIOLATION = ERROR 🚨🚨🚨:

1. START WITH THE EXACT CURRENT DIAGRAM shown above
2. Your output MUST include ALL ${currentDiagram.elements.length} existing elements
3. Your output MUST include ALL ${currentDiagram.connections?.length || 0} existing connections
4. KEEP all element properties (id, name, x, y, attributes, methods)
5. ONLY modify/add/remove what the user explicitly requested

EXAMPLE: Current has ["Usuario", "Producto", "Pedido"] and user says "add Categoria class"
❌ WRONG: Return only {"elements": [{"name": "Categoria"}]}
✅ CORRECT: Return {"elements": [{"name": "Usuario"}, {"name": "Producto"}, {"name": "Pedido"}, {"name": "Categoria"}]}

${MODIFICATION_PROMPT}

Remember: Output ONLY the complete JSON object with ALL elements. Start with { and end with }.`;
        } else {
            prompt = `${SYSTEM_PROMPT}

USER REQUEST:
Create a professional UML class diagram based on these requirements:

${userInput}

CRITICAL: Output ONLY the JSON object. Start with { and end with }.`;
        }
        const response = await genAI.models.generateContent({
            model: "gemini-2.0-flash-exp",
            contents: prompt
        });
        let text = response.text.trim();
        text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No valid JSON found in AI response');
        }
        return JSON.parse(jsonMatch[0]);
    }

    static postProcessDiagram(diagram) {
        if (!diagram || typeof diagram !== 'object') {
            throw new Error('Invalid diagram structure');
        }
        if (!Array.isArray(diagram.elements)) {
            throw new Error('Diagram must have elements array');
        }
        if (!Array.isArray(diagram.connections)) {
            diagram.connections = [];
        }
        diagram.elements.forEach((element, index) => {
            if (!element.id) element.id = `element_${index + 1}`;
            if (!element.type) element.type = 'class';
            if (!element.name) throw new Error(`Element ${index} missing name`);
            if (element.x === undefined) element.x = 67 + (index % 3) * 450;
            if (element.y === undefined) element.y = 89 + Math.floor(index / 3) * 380;
            if (element.selected === undefined) element.selected = false;
            if (element.stereotype === undefined) element.stereotype = "";
            if (element.visibility === undefined) element.visibility = "public";
            if (!Array.isArray(element.connections)) element.connections = [];
            if (!Array.isArray(element.attributes)) element.attributes = [];
            if (!Array.isArray(element.methods)) element.methods = [];
            element.attributes.forEach((attr, attrIdx) => {
                if (!attr.name) throw new Error(`Attribute ${attrIdx} in ${element.name} missing name`);
                if (!attr.type) attr.type = 'String';
                if (attr.visibility === undefined) attr.visibility = 'private';
                if (attr.isStatic === undefined) attr.isStatic = false;
                if (attr.isPrimaryKey === undefined) attr.isPrimaryKey = false;
                if (attr.isForeignKey === undefined) attr.isForeignKey = false;
                if (attr.defaultValue === undefined) {
                    if (attr.type === 'String') attr.defaultValue = '""';
                    else if (attr.type === 'Boolean') attr.defaultValue = 'false';
                    else attr.defaultValue = '0';
                }
                if (attr.isForeignKey && !attr.sqlType) {
                    if (attr.type === 'String') attr.sqlType = 'VARCHAR(255)';
                    else if (attr.type === 'Integer') attr.sqlType = 'INTEGER';
                    else if (attr.type === 'Long') attr.sqlType = 'BIGINT';
                }
                if (attr.isForeignKey && attr.isRelationshipAttribute === undefined) {
                    attr.isRelationshipAttribute = true;
                }
            });
            if (!Array.isArray(element.methods)) {
                element.methods = [];
            }
        });

        diagram.connections.forEach((conn, index) => {
            if (!conn.id) conn.id = `conn_${Date.now()}_${index}`;
            if (!conn.source || !conn.target) {
                throw new Error(`Connection ${index} missing source or target`);
            }
            if (!conn.type) conn.type = 'association';
            if (!conn.sourceMultiplicity) conn.sourceMultiplicity = '1';
            if (!conn.targetMultiplicity) conn.targetMultiplicity = '0..*';
            if (!conn.label) conn.label = '';
            if (!conn.markerOrientation) conn.markerOrientation = 'start';
        });
        AIController.cleanOrphanForeignKeys(diagram);
        diagram.connections.forEach(conn => {
            AIController.applyRelationshipRules(diagram, conn);
        });
        return diagram;
    }

    static cleanOrphanForeignKeys(diagram) {
        diagram.elements.forEach(element => {
            const incomingRelations = diagram.connections.filter(conn => conn.target === element.id);
            const validReferencedEntities = new Set();
            incomingRelations.forEach(rel => {
                const sourceElement = diagram.elements.find(e => e.id === rel.source);
                if (sourceElement) {
                    validReferencedEntities.add(sourceElement.name);
                }
            });
            const outgoingRelations = diagram.connections.filter(conn => conn.source === element.id);
            const shouldNotHaveReferences = new Set();
            outgoingRelations.forEach(rel => {
                const targetElement = diagram.elements.find(e => e.id === rel.target);
                if (targetElement) {
                    shouldNotHaveReferences.add(targetElement.name);
                }
            });
            const originalLength = element.attributes.length;
            element.attributes = element.attributes.filter(attr => {
                if (!attr.isForeignKey && !attr.isRelationshipAttribute) {
                    return true;
                }
                if (attr.isForeignKey || attr.isRelationshipAttribute) {
                    const referencedEntity = attr.referencedEntity;
                    if (shouldNotHaveReferences.has(referencedEntity)) {
                        return false;
                    }
                    const hasValidRelation = validReferencedEntities.has(referencedEntity);
                    if (!hasValidRelation) {
                        return false;
                    }
                    return true;
                }
                return true;
            });
            const removedCount = originalLength - element.attributes.length;
        });
    }

    static applyRelationshipRules(diagram, relationship) {
        const sourceElement = diagram.elements.find(e => e.id === relationship.source);
        const targetElement = diagram.elements.find(e => e.id === relationship.target);
        if (!sourceElement || !targetElement) {
            console.warn('⚠️ Relationship references non-existent elements');
            return;
        }
        const sourcePK = AIController.getPrimaryKey(sourceElement);
        if (!sourcePK) {
            console.warn(`⚠️ Source ${sourceElement.name} has no primary key`);
            return;
        }
        const fkName = `codigo_${sourceElement.name.toLowerCase()}`;
        switch (relationship.type) {
            case 'composition':
                AIController.ensureForeignKey(targetElement, fkName, sourcePK.type, true, sourceElement.name, sourcePK.name);
                break;

            case 'aggregation':
            case 'association':
            case 'dependency':
            case 'implementation':
                AIController.ensureForeignKey(targetElement, fkName, sourcePK.type, false, sourceElement.name, sourcePK.name);
                break;

            case 'inheritance':
                AIController.ensureForeignKey(targetElement, fkName, sourcePK.type, true, sourceElement.name, sourcePK.name);
                break;

            case 'many-to-many':
                AIController.ensurePrimaryKey(targetElement);
                break;
        }
    }

    static getPrimaryKey(element) {
        return element.attributes.find(attr => attr.isPrimaryKey);
    }

    static ensurePrimaryKey(element) {
        const hasPK = element.attributes.some(attr => attr.isPrimaryKey);
        if (!hasPK) {
            const pkAttr = element.attributes.find(attr => 
                attr.name.toLowerCase().includes('codigo') || 
                attr.name.toLowerCase().includes('id')
            );
            if (pkAttr) {
                pkAttr.isPrimaryKey = true;
            } else if (element.attributes.length > 0) {
                element.attributes[0].isPrimaryKey = true;
            } else {
                element.attributes.unshift({
                    name: 'codigo',
                    type: 'String',
                    visibility: 'public',
                    isStatic: false,
                    isPrimaryKey: true,
                    isForeignKey: false,
                    defaultValue: '""'
                });
            }
        }
    }

    static ensureForeignKey(element, fkName, fkType, alsoMakePK, referencedEntity, referencedField) {
        const existingFK = element.attributes.find(attr => 
            attr.name === fkName || (attr.isForeignKey && attr.referencedEntity === referencedEntity)
        );
        if (!existingFK) {
            const sqlType = fkType === 'String' ? 'VARCHAR(255)' : 
                           fkType === 'Integer' ? 'INTEGER' : 
                           fkType === 'Long' ? 'BIGINT' : 'VARCHAR(255)';
            element.attributes.push({
                name: fkName,
                type: fkType,
                sqlType: sqlType,
                visibility: 'private',
                isForeignKey: true,
                isPrimaryKey: alsoMakePK,
                referencedEntity: referencedEntity,
                referencedField: referencedField,
                referencedType: fkType,
                isRelationshipAttribute: true
            });
        } else if (alsoMakePK && !existingFK.isPrimaryKey) {
            existingFK.isPrimaryKey = true;
        }
    }

    static async transcribeAudio(audioFile) {
        const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                              process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';

        if (!hasValidOpenAI) {
            throw new Error('Audio transcription requires OpenAI API key');
        }
        const tempPath = path.join(__dirname, '../../temp/', `audio_${Date.now()}.wav`);
        const tempDir = path.dirname(tempPath);
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        fs.writeFileSync(tempPath, audioFile.buffer);
        try {
            const transcription = await openai.audio.transcriptions.create({
                file: fs.createReadStream(tempPath),
                model: "whisper-1",
                language: "es"
            });
            fs.unlinkSync(tempPath);
            return transcription.text;
        } catch (error) {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
            throw error;
        }
    }

    static async analyzeImage(imageFile) {
        const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                              process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';

        if (!hasValidOpenAI) {
            throw new Error('Image analysis requires OpenAI API key');
        }
        const base64Image = imageFile.buffer.toString('base64');
        const imageUrl = `data:${imageFile.mimetype};base64,${base64Image}`;
        const response = await openai.chat.completions.create({
            model: "gpt-4-vision-preview",
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: `Analyze this image and extract information to create a UML class diagram. Identify:

1. Entity/Class names
2. Attributes with their data types (String, Integer, Long, Boolean, Date, etc.)
3. Relationships between entities (composition, aggregation, association, inheritance, etc.)
4. Primary keys and foreign keys
5. Multiplicities (1, 0..1, 1..*, 0..*)
6. Any business rules or constraints

Provide a detailed, structured description that can be used to generate a professional UML class diagram.`
                        },
                        {
                            type: "image_url",
                            image_url: { url: imageUrl }
                        }
                    ]
                }
            ],
            max_tokens: 2000
        });

        return response.choices[0].message.content;
    }

    static async getAIFeatures(req, res) {
        try {
            const hasOpenAI = process.env.OPENAI_API_KEY && 
                             process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';
            const hasGoogleAI = process.env.GOOGLE_AI_KEY && 
                               process.env.GOOGLE_AI_KEY !== 'your_google_ai_key_here';

            res.json({
                success: true,
                features: {
                    textToUML: hasOpenAI || hasGoogleAI,
                    voiceToUML: hasOpenAI,
                    imageToUML: hasOpenAI,
                    diagramModification: hasOpenAI || hasGoogleAI,
                    providers: {
                        openai: hasOpenAI,
                        googleAI: hasGoogleAI
                    },
                    models: {
                        openai: hasOpenAI ? ['gpt-4-turbo-preview', 'whisper-1', 'gpt-4-vision-preview'] : [],
                        googleAI: hasGoogleAI ? ['gemini-2.0-flash-exp'] : []
                    }
                }
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
}

export default AIController;