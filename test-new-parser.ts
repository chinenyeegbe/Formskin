import * as fs from 'fs';

// Types from schema
type ParsedQuestion = any;
type ParsedSection = any;

export class PrototypeParser {
    private jsFormData: any;
    public sections: ParsedSection[] = [];
    public questions: ParsedQuestion[] = [];

    constructor() {
        this.jsFormData = JSON.parse(fs.readFileSync('fb-data.json', 'utf8'));
    }

    public parseSections(): void {
        const items = this.jsFormData[1]?.[1];
        if (!Array.isArray(items)) {
            this.sections.push({ id: 'default', title: '', order: 0, questionIds: [] });
            return;
        }

        // Default section for items before the first explicit section
        this.sections.push({
            id: 'default',
            title: '',
            description: undefined,
            order: 0,
            questionIds: []
        });

        let sectionOrder = 1;
        items.forEach((item: any) => {
            // Type 8 is Section Header
            if (item[3] === 8) {
                this.sections.push({
                    id: item[0].toString(),
                    title: item[1] || '',
                    description: item[2] || undefined,
                    order: sectionOrder++,
                    questionIds: []
                });
            }
        });
    }

    public parseQuestions(): ParsedQuestion[] {
        const items = this.jsFormData[1]?.[1];
        if (!Array.isArray(items)) return [];

        let currentSectionId = 'default';
        let questionOrder = 0;

        items.forEach((item: any, idx: number) => {
            if (item[3] === 8) {
                currentSectionId = item[0].toString();
                return;
            }

            const typeCode = item[3];
            const title = item[1] || '';
            const description = item[2] || undefined; // usually null for questions

            // Some items (like type 9 date) might not have questionData array if not required etc, but typically item[4] is the array
            const questionData = item[4];
            if (!questionData || !questionData[0]) return;

            const entryId = questionData[0][0];
            const required = questionData[0][2] === 1;
            const optionsArray = questionData[0][1];
            const fieldName = `entry.${entryId}`;

            let type = 'short_answer';
            let options: any[] = [];

            switch (typeCode) {
                case 0: type = 'short_answer'; break;
                case 1: type = 'paragraph'; break;
                case 2: type = 'multiple_choice'; break;
                case 3: type = 'dropdown'; break;
                case 4: type = 'checkboxes'; break;
                case 5: type = 'linear_scale'; break;
                case 7: type = 'grid'; break;
                case 9: type = 'date'; break;
                case 10: type = 'time'; break;
                default: type = 'short_answer';
            }

            if (optionsArray && (type === 'multiple_choice' || type === 'dropdown' || type === 'checkboxes' || type === 'linear_scale')) {
                options = optionsArray.map((opt: any) => {
                    const optVal = opt[0];
                    const goToSection = typeof opt[5] !== 'undefined' && opt[5] !== null ? opt[5].toString() : undefined;
                    return {
                        value: optVal,
                        text: optVal,
                        goToSection: goToSection
                    };
                });
            }

            const question = {
                text: title,
                description,
                type,
                required,
                options: options.length > 0 ? options : undefined,
                fieldName,
                order: questionOrder++,
                sectionId: currentSectionId
            };

            this.questions.push(question);

            // Add to section
            const section = this.sections.find(s => s.id === currentSectionId);
            if (section) {
                section.questionIds.push(`question_${idx}`);
            }
        });

        return this.questions;
    }
}

const parser = new PrototypeParser();
parser.parseSections();
const q = parser.parseQuestions();
console.log("Sections:", JSON.stringify(parser.sections, null, 2));
console.log(`Parsed ${q.length} questions.`);
