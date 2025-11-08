import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { updateSala } from '../models/sala.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize OpenAI client
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'your_openai_api_key_here'
});

// Initialize Google AI client (free version)
const genAI = new GoogleGenAI({
    apiKey: process.env.GOOGLE_AI_KEY || 'your_google_ai_key_here'
});

const SYSTEM_PROMPT = `You are an expert UML class diagram architect with deep knowledge of object-oriented design patterns, database modeling, and enterprise application architecture. Your task is to generate valid, professional UML class diagrams based on user requirements.

CRITICAL: Your response MUST be ONLY a valid JSON object representing the UML diagram. NO additional text, NO explanations, NO markdown code blocks, NO comments - JUST the JSON object.

JSON FORMAT SPECIFICATION:
{
    "elements": [
        {
            "id": "element_1",
            "type": "class",
            "x": 100,
            "y": 100,
            "selected": false,
            "name": "ClassName",
            "attributes": [
                {
                    "name": "attributeName",
                    "type": "String|Integer|Long|Double|Boolean|Date",
                    "visibility": "public|private|protected",
                    "isStatic": false,
                    "isPrimaryKey": boolean,
                    "isForeignKey": boolean,
                    "defaultValue": "\"\""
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
            "id": "conn_unique_id",
            "source": "source_element_id",
            "target": "target_element_id",
            "type": "composition|aggregation|association|inheritance|dependency|implementation",
            "sourceMultiplicity": "1|0..1|1..*|0..*",
            "targetMultiplicity": "1|0..1|1..*|0..*",
            "label": "",
            "markerOrientation": "start"
        }
    ]
}

IMPORTANT FORMATTING RULES:
1. Each element MUST have: id (e.g., "element_1"), type ("class"), x, y coordinates, selected (false), name, attributes array, methods array (can be empty []), stereotype (""), visibility ("public"), connections (empty array [])
2. Attributes MUST have: name, type (String/Integer/Long/Double/Boolean/Date), visibility, isStatic (false), isPrimaryKey, isForeignKey (if applicable), defaultValue ("\"\")
3. Position elements with x starting at 100 and increment by 300-400 for horizontal spacing, y can be 100, 200, 300, etc.
4. Generate unique IDs: "element_1", "element_2", etc. for elements and "conn_timestamp" for connections
5. For Integer type, use "Integer" (not "int"), for String use "String", for primary keys typically use "String" or "Integer"

STRICT RELATIONSHIP RULES (MANDATORY):

1. COMPOSITION:
   - Side A (container/parent): multiplicity = "1"
   - Side B (contained/child): multiplicity = "0..*" OR "1..*"
   - Side B attributes: MUST have isPrimaryKey=true AND isForeignKey=true
   - Semantic: Strong ownership, child cannot exist without parent

2. AGGREGATION:
   - Side A (whole): multiplicity = "1"
   - Side B (part): multiplicity = "1..*"
   - Side B attributes: MUST have isForeignKey=true (isPrimaryKey=false)
   - Semantic: Weak ownership, parts can exist independently

3. ASSOCIATION:
   - Side A: multiplicity = "1" OR "0..1"
   - Side B: multiplicity = "1..*" OR "0..*" OR "0..1" OR "1"
   - CONSTRAINT: If Side A = "0..1", then Side B = "1..*" OR "0..*" OR "1"
   - CONSTRAINT: If Side A = "1", then Side B = "1..*" OR "0..*" OR "0..1"
   - Side B (many side): MUST have isForeignKey=true (isPrimaryKey=false)
   - Semantic: Bi-directional navigable relationship

4. MANY-TO-MANY:
   - Side A: multiplicity = "1..*" OR "0..*"
   - Side B: multiplicity = "1..*" OR "0..*"
   - Both sides: MUST have isPrimaryKey=true AND isForeignKey=true
   - System generates intermediate junction table automatically
   - Semantic: Multiple instances on both sides can be related

5. INHERITANCE (Generalization):
   - Side A (parent/superclass): multiplicity = "1"
   - Side B (child/subclass): multiplicity = "0..*" OR "1..*"
   - Side B attributes: MUST have isPrimaryKey=true AND isForeignKey=true
   - Parent MUST have at least one attribute with isPrimaryKey=true
   - Child MUST NOT have standalone primary key (only inherited FK-PK)
   - Semantic: "IS-A" relationship, subclass inherits from superclass

6. DEPENDENCY:
   - Side A (independent): multiplicity = "1"
   - Side B (dependent): multiplicity = "1..*" OR "0..*"
   - Side B attributes: MUST have isForeignKey=true (isPrimaryKey=false)
   - Semantic: One class uses or depends on another temporarily

7. IMPLEMENTATION (Realization):
   - Side A (interface/abstract): multiplicity = "1"
   - Side B (implementer/concrete): multiplicity = "1..*" OR "0..*"
   - Side B attributes: MUST have isForeignKey=true (isPrimaryKey=false)
   - Semantic: Class implements an interface or abstract class

PRIMARY KEY & FOREIGN KEY RULES:
- Every entity class SHOULD have at least one isPrimaryKey=true attribute
- Primary keys are typically: id, userId, productId, etc.
- Foreign keys reference primary keys from related classes
- In inheritance: child inherits parent PK as FK-PK combo
- In many-to-many: junction table has composite PK from both sides
- Foreign key names should reflect relationship: userId, productId, orderId, etc.

DATA TYPE STANDARDS:
- Use standard types: String, Integer, Long, Double, Boolean, Date, DateTime, BigDecimal
- For IDs: prefer Long or Integer
- For money/currency: prefer BigDecimal
- For text: String (with length constraints implied)
- For flags/status: Boolean or Enum types

BEST PRACTICES:
1. Generate unique IDs with prefixes: "class_user", "class_order", "rel_user_order"
2. Position classes logically: parents above children, related classes nearby
3. Use minimum 250px separation between classes for readability
4. Include appropriate getter/setter methods for private attributes
5. Use meaningful relationship labels when helpful
6. Follow proper visibility patterns: attributes private, methods public
7. Include proper CRUD methods where appropriate
8. Consider cascade operations in composition relationships

RESPONSE FORMAT:
Output ONLY the JSON object. Start with { and end with }. No other text whatsoever.`;

const GOOGLE_AI_PROMPT = SYSTEM_PROMPT;

class AIController {
    // Generate UML diagram from text, voice, or image
    static async generateDiagram(req, res) {
        try {
            const { type, content, salaId } = req.body;
            let userInput = '';
            let responseMessage = '';

            console.log('🤖 AI Request:', { type, salaId, hasContent: !!content });

            switch (type) {
                case 'text':
                    userInput = content;
                    responseMessage = '✅ UML diagram generated from your text description';
                    break;

                case 'voice':
                    // Handle audio file from FormData
                    if (req.files && req.files.audio) {
                        userInput = await AIController.transcribeAudio(req.files.audio[0]);
                        responseMessage = `✅ UML diagram generated from voice: "${userInput}"`;
                    } else {
                        throw new Error('Audio file not found in request');
                    }
                    break;

                case 'image':
                    // Handle image file from FormData
                    if (req.files && req.files.image) {
                        userInput = await AIController.analyzeImage(req.files.image[0]);
                        responseMessage = `✅ UML diagram generated from image analysis`;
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

            console.log('📝 User Input:', userInput.substring(0, 100) + '...');

            // Try OpenAI first, fallback to Google AI
            let diagram;
            let aiProvider = 'Unknown';

            try {
                // Attempt with OpenAI
                const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                                      process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';
                
                if (hasValidOpenAI) {
                    console.log('🔵 Attempting with OpenAI...');
                    diagram = await AIController.generateUMLFromOpenAI(userInput);
                    aiProvider = 'OpenAI GPT-4';
                    console.log('✅ OpenAI generated diagram successfully');
                } else {
                    throw new Error('OpenAI API key not configured');
                }

            } catch (openAIError) {
                console.warn('⚠️ OpenAI failed:', openAIError.message);
                
                try {
                    // Fallback to Google AI
                    const hasValidGoogleAI = process.env.GOOGLE_AI_KEY && 
                                            process.env.GOOGLE_AI_KEY !== 'your_google_ai_key_here';
                    
                    if (hasValidGoogleAI) {
                        console.log('🟢 Falling back to Google AI (Gemini)...');
                        diagram = await AIController.generateUMLFromGoogleAI(userInput);
                        aiProvider = 'Google Gemini';
                        console.log('✅ Google AI generated diagram successfully');
                    } else {
                        throw new Error('Google AI API key not configured');
                    }

                } catch (googleAIError) {
                    console.error('❌ Both AI providers failed');
                    console.error('OpenAI Error:', openAIError.message);
                    console.error('Google AI Error:', googleAIError.message);
                    
                    // Return error without modifying anything
                    return res.status(503).json({
                        success: false,
                        error: 'AI services unavailable. Please configure at least one API key (OPENAI_API_KEY or GOOGLE_AI_KEY) in the .env file.',
                        details: {
                            openai: openAIError.message,
                            google: googleAIError.message
                        },
                        help: 'Get OpenAI key: https://platform.openai.com/api-keys or Google AI key: https://makersuite.google.com/app/apikey'
                    });
                }
            }

            // Validate and enhance the diagram
            AIController.validateAndEnhanceDiagram(diagram);

            // Ensure connections array exists (even if empty)
            if (!diagram.connections) {
                diagram.connections = [];
            }

            console.log('📊 Final diagram structure:', JSON.stringify(diagram, null, 2).substring(0, 500) + '...');

            // Save diagram to database and broadcast via socket
            if (salaId) {
                try {
                    const io = req.app.get('io');
                    const xmlString = JSON.stringify(diagram);
                    
                    console.log('💾 Guardando diagrama en sala:', salaId);
                    await updateSala(salaId, null, xmlString, null, io);
                    console.log('✅ Diagrama guardado y enviado por socket');
                } catch (saveError) {
                    console.error('❌ Error guardando diagrama en sala:', saveError.message);
                    // Continue anyway, still return the diagram
                }
            } else {
                console.warn('⚠️ No salaId provided, diagram not saved to database');
            }

            res.json({
                success: true,
                message: `${responseMessage} (powered by ${aiProvider})`,
                diagram: diagram,
                originalInput: userInput,
                aiProvider: aiProvider
            });

        } catch (error) {
            console.error('❌ Error in AI Controller:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Internal server error'
            });
        }
    }

    // Generate UML diagram using OpenAI GPT
    static async generateUMLFromOpenAI(userInput) {
        try {
            const completion = await openai.chat.completions.create({
                model: "gpt-4-turbo-preview",
                messages: [
                    {
                        role: "system",
                        content: SYSTEM_PROMPT
                    },
                    {
                        role: "user",
                        content: `Create a professional UML class diagram based on these requirements:\n\n${userInput}\n\nRemember: Output ONLY the JSON object, nothing else.`
                    }
                ],
                temperature: 0.3,
                max_tokens: 4000,
                response_format: { type: "json_object" }
            });

            const response = completion.choices[0].message.content.trim();
            
            // Parse JSON response
            const diagram = JSON.parse(response);

            return diagram;

        } catch (error) {
            console.error('❌ OpenAI Error:', error.message);
            throw new Error(`OpenAI generation failed: ${error.message}`);
        }
    }

    // Generate UML diagram using Google AI (Gemini)
    static async generateUMLFromGoogleAI(userInput) {
        try {
            const prompt = `${GOOGLE_AI_PROMPT}

USER REQUEST:
Create a professional UML class diagram based on these requirements:

${userInput}

CRITICAL REMINDER: Output ONLY the JSON object. No text before or after. Start with { and end with }.`;

            console.log('🔄 Using Google AI (Free Version)...');
            
            const response = await genAI.models.generateContent({
                model: "gemini-2.0-flash-exp",
                contents: prompt
            });

            console.log('✅ Google AI response received!');

            let text = response.text.trim();

            console.log('📝 Extracted text:', text.substring(0, 300) + '...');

            // Clean up response - remove markdown code blocks if present
            text = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
            
            // Find JSON object
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No valid JSON found in response');
            }

            const diagram = JSON.parse(jsonMatch[0]);
            return diagram;

        } catch (error) {
            console.error('❌ Google AI Error:', error.message || JSON.stringify(error));
            throw new Error(`Google AI generation failed: ${error.message || JSON.stringify(error)}`);
        }
    }

    // Get demo diagram when AI is not available
    static getDemoDiagram() {
        return {
            elements: [
                {
                    id: "class_user",
                    type: "class",
                    name: "User",
                    attributes: [
                        { name: "userId", type: "Long", visibility: "private", isPrimaryKey: true, isForeignKey: false },
                        { name: "username", type: "String", visibility: "private", isPrimaryKey: false, isForeignKey: false },
                        { name: "email", type: "String", visibility: "private", isPrimaryKey: false, isForeignKey: false },
                        { name: "password", type: "String", visibility: "private", isPrimaryKey: false, isForeignKey: false }
                    ],
                    methods: [
                        { name: "getUserId", returnType: "Long", parameters: [], visibility: "public" },
                        { name: "getUsername", returnType: "String", parameters: [], visibility: "public" },
                        { name: "setUsername", returnType: "void", parameters: [{ name: "username", type: "String" }], visibility: "public" }
                    ],
                    position: { x: 100, y: 100 }
                },
                {
                    id: "class_order",
                    type: "class",
                    name: "Order",
                    attributes: [
                        { name: "orderId", type: "Long", visibility: "private", isPrimaryKey: true, isForeignKey: false },
                        { name: "userId", type: "Long", visibility: "private", isPrimaryKey: false, isForeignKey: true },
                        { name: "orderDate", type: "Date", visibility: "private", isPrimaryKey: false, isForeignKey: false },
                        { name: "total", type: "BigDecimal", visibility: "private", isPrimaryKey: false, isForeignKey: false }
                    ],
                    methods: [
                        { name: "getOrderId", returnType: "Long", parameters: [], visibility: "public" },
                        { name: "calculateTotal", returnType: "BigDecimal", parameters: [], visibility: "public" }
                    ],
                    position: { x: 450, y: 100 }
                }
            ],
            relationships: [
                {
                    id: "rel_user_order",
                    type: "association",
                    source: "class_user",
                    target: "class_order",
                    sourceMultiplicity: "1",
                    targetMultiplicity: "0..*",
                    label: "places"
                }
            ]
        };
    }

    // Transcribe audio using OpenAI Whisper or Google AI
    static async transcribeAudio(audioFile) {
        try {
            // Try OpenAI Whisper first
            const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                                  process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';

            if (hasValidOpenAI) {
                // Save the audio file temporarily
                const tempPath = path.join(__dirname, '../../temp/', `audio_${Date.now()}.wav`);
                
                // Create temp directory if it doesn't exist
                const tempDir = path.dirname(tempPath);
                if (!fs.existsSync(tempDir)) {
                    fs.mkdirSync(tempDir, { recursive: true });
                }

                fs.writeFileSync(tempPath, audioFile.buffer);

                const transcription = await openai.audio.transcriptions.create({
                    file: fs.createReadStream(tempPath),
                    model: "whisper-1",
                });

                // Clean up temp file
                fs.unlinkSync(tempPath);

                return transcription.text;
            } else {
                throw new Error('Audio transcription requires OpenAI API key');
            }

        } catch (error) {
            console.error('❌ Error transcribing audio:', error);
            throw new Error(`Audio transcription failed: ${error.message}`);
        }
    }

    // Analyze image using OpenAI Vision or Google AI
    static async analyzeImage(imageFile) {
        try {
            const hasValidOpenAI = process.env.OPENAI_API_KEY && 
                                  process.env.OPENAI_API_KEY !== 'your_openai_api_key_here';

            if (hasValidOpenAI) {
                // Use OpenAI Vision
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
                                    text: "Analyze this image and describe the system, classes, entities, or concepts you see. Provide a detailed description for creating a UML class diagram including: entity names, attributes with data types, relationships between entities, and any business rules or constraints visible."
                                },
                                {
                                    type: "image_url",
                                    image_url: {
                                        url: imageUrl
                                    }
                                }
                            ]
                        }
                    ],
                    max_tokens: 1500
                });

                return response.choices[0].message.content;

            } else if (process.env.GOOGLE_AI_KEY && process.env.GOOGLE_AI_KEY !== 'your_google_ai_key_here') {
                // Fallback to Google AI Vision
                const prompt = "Analyze this image and describe the system, classes, entities, or concepts you see. Provide a detailed description for creating a UML class diagram including: entity names, attributes with data types, relationships between entities, and any business rules or constraints visible.";

                console.log('🔄 Using Google AI for image analysis...');
                
                const model = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
                
                const base64Image = imageFile.buffer.toString('base64');
                
                const imageParts = [
                    {
                        inlineData: {
                            data: base64Image,
                            mimeType: imageFile.mimetype
                        }
                    }
                ];
                
                const result = await model.generateContent([prompt, ...imageParts]);
                const response = await result.response;
                
                console.log('✅ Google AI image analysis complete!');
                return response.text();

            } else {
                throw new Error('Image analysis requires OpenAI or Google AI API key');
            }

        } catch (error) {
            console.error('❌ Error analyzing image:', error);
            throw new Error(`Image analysis failed: ${error.message}`);
        }
    }

    // Validate and enhance diagram structure
    static validateAndEnhanceDiagram(diagram) {
        if (!diagram || typeof diagram !== 'object') {
            throw new Error('Invalid diagram: must be an object');
        }

        if (!Array.isArray(diagram.elements)) {
            throw new Error('Invalid diagram: elements must be an array');
        }

        if (!Array.isArray(diagram.connections)) {
            diagram.connections = [];
        }

        // Validate and enhance each element
        diagram.elements.forEach((element, index) => {
            if (!element.id || !element.type || !element.name) {
                throw new Error(`Element ${index} missing required fields: id, type, or name`);
            }

            // Add missing required fields for frontend
            if (element.x === undefined) element.x = 100 + (index % 3) * 400;
            if (element.y === undefined) element.y = 100 + Math.floor(index / 3) * 300;
            if (element.selected === undefined) element.selected = false;
            if (element.stereotype === undefined) element.stereotype = "";
            if (element.visibility === undefined) element.visibility = "public";
            if (!Array.isArray(element.connections)) element.connections = [];

            if (!Array.isArray(element.attributes)) {
                element.attributes = [];
            }

            // Ensure all attributes have required fields
            element.attributes.forEach((attr, attrIndex) => {
                if (!attr.name || !attr.type) {
                    throw new Error(`Attribute ${attrIndex} in ${element.name} missing name or type`);
                }
                if (attr.visibility === undefined) attr.visibility = 'public';
                if (attr.isStatic === undefined) attr.isStatic = false;
                if (attr.isPrimaryKey === undefined) attr.isPrimaryKey = false;
                if (attr.isForeignKey === undefined) attr.isForeignKey = false;
                if (attr.defaultValue === undefined) attr.defaultValue = '""';
            });

            if (!Array.isArray(element.methods)) {
                element.methods = [];
            }

            // Ensure all methods have required fields
            element.methods.forEach((method, methodIndex) => {
                if (!method.name) {
                    throw new Error(`Method ${methodIndex} in ${element.name} missing name`);
                }
                if (!method.returnType) method.returnType = 'void';
                if (!Array.isArray(method.parameters)) method.parameters = [];
                if (method.visibility === undefined) method.visibility = 'public';
            });
        });

        // Validate connections
        diagram.connections.forEach((conn, index) => {
            if (!conn.id || !conn.type || !conn.source || !conn.target) {
                throw new Error(`Connection ${index} missing required fields`);
            }

            // Ensure multiplicities exist
            if (!conn.sourceMultiplicity) conn.sourceMultiplicity = '1';
            if (!conn.targetMultiplicity) conn.targetMultiplicity = '0..*';
            if (!conn.label) conn.label = '';
            if (!conn.markerOrientation) conn.markerOrientation = 'start';

            // Validate connection type
            const validTypes = ['composition', 'aggregation', 'association', 'many-to-many', 'inheritance', 'dependency', 'implementation'];
            if (!validTypes.includes(conn.type)) {
                console.warn(`⚠️ Invalid connection type: ${conn.type}, defaulting to 'association'`);
                conn.type = 'association';
            }

            // Apply relationship rules for FK/PK
            AIController.applyRelationshipRules(diagram, conn);
        });

        return true;
    }

    // Apply FK/PK rules based on relationship type
    static applyRelationshipRules(diagram, relationship) {
        const sourceElement = diagram.elements.find(e => e.id === relationship.source);
        const targetElement = diagram.elements.find(e => e.id === relationship.target);

        if (!sourceElement || !targetElement) {
            console.warn(`⚠️ Relationship references non-existent elements`);
            return;
        }

        const sourceName = sourceElement.name;
        const targetName = targetElement.name;

        switch (relationship.type) {
            case 'composition':
                // Target should have PK+FK
                AIController.ensurePrimaryKey(sourceElement);
                AIController.ensureForeignKey(targetElement, sourceName, true);
                break;

            case 'aggregation':
            case 'association':
            case 'dependency':
            case 'implementation':
                // Target should have FK
                AIController.ensurePrimaryKey(sourceElement);
                AIController.ensureForeignKey(targetElement, sourceName, false);
                break;

            case 'many-to-many':
                // Both should have PK+FK
                AIController.ensurePrimaryKey(sourceElement);
                AIController.ensurePrimaryKey(targetElement);
                // FK will be in intermediate table (handled by frontend)
                break;

            case 'inheritance':
                // Parent must have PK, child gets PK+FK
                AIController.ensurePrimaryKey(sourceElement);
                AIController.ensureForeignKey(targetElement, sourceName, true);
                break;
        }
    }

    // Ensure element has a primary key
    static ensurePrimaryKey(element) {
        const hasPK = element.attributes.some(attr => attr.isPrimaryKey);
        if (!hasPK && element.attributes.length > 0) {
            // Try to find an id-like attribute
            const idAttr = element.attributes.find(attr => 
                attr.name.toLowerCase().includes('id')
            );
            if (idAttr) {
                idAttr.isPrimaryKey = true;
            } else {
                // Mark first attribute as PK
                element.attributes[0].isPrimaryKey = true;
            }
        } else if (!hasPK) {
            // Add a default PK
            element.attributes.unshift({
                name: element.name.toLowerCase() + 'Id',
                type: 'Long',
                visibility: 'private',
                isPrimaryKey: true,
                isForeignKey: false
            });
        }
    }

    // Ensure element has foreign key to related entity
    static ensureForeignKey(element, relatedEntityName, alsoMakePK = false) {
        const fkName = relatedEntityName.toLowerCase() + 'Id';
        const hasFk = element.attributes.some(attr => 
            attr.name === fkName || (attr.isForeignKey && attr.name.includes(relatedEntityName.toLowerCase()))
        );

        if (!hasFk) {
            element.attributes.push({
                name: fkName,
                type: 'Long',
                visibility: 'private',
                isPrimaryKey: alsoMakePK,
                isForeignKey: true
            });
        }
    }

    // Get available AI features
    static async getAIFeatures(req, res) {
        try {
            res.json({
                success: true,
                features: {
                    textToUML: true,
                    voiceToUML: true,
                    imageToUML: true,
                    models: ['gpt-3.5-turbo', 'whisper-1', 'gpt-4-vision-preview']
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