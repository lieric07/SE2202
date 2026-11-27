const MISSING_TEXT = "N/A";

//Order of the terms within one year, used when sorting by semester
const TERM_ORDER = { Winter: 0, Spring: 1, Summer: 2, Fall: 3 };

//Fields shown in the details panel, in display order
const DETAIL_FIELDS = [
    ["Title", "title"],
    ["Department", "department"],
    ["Level", "level"],
    ["Credits", "credits"],
    ["Instructor", "instructor"],
    ["Semester", "semester"]
];

//Represents one course. Missing or invalid fields are stored as null and
//shown as "N/A", so every course can be treated the same way.
//Properties surrounded by double underscores are meant to be private.
class Course {
    constructor(data) {
        if (typeof data !== "object" || data === null) {
            throw new Error("Course data must be an object.");
        }

        this.__id__ = Course.cleanText(data.id);
        if (this.__id__ === null) {
            throw new Error("Course is missing an id.");
        }

        this.__title__ = Course.cleanText(data.title);
        this.__department__ = Course.cleanText(data.department);
        this.__level__ = Course.cleanNumber(data.level);
        this.__credits__ = Course.cleanNumber(data.credits);
        this.__instructor__ = Course.cleanText(data.instructor);
        this.__description__ = Course.cleanText(data.description);
        this.__semester__ = Course.cleanText(data.semester);
    }

    //Returns a trimmed string, or null if the value is missing or empty.
    static cleanText(value) {
        if (typeof value === "number") {
            return String(value);
        }
        if (typeof value !== "string" || value.trim() === "") {
            return null;
        }
        return value.trim();
    }

    //Returns the value if it is a number, otherwise null.
    static cleanNumber(value) {
        return typeof value === "number" ? value : null;
    }

    get id() {
        return this.__id__;
    }

    get title() {
        return this.__title__;
    }

    get department() {
        return this.__department__;
    }

    get level() {
        return this.__level__;
    }

    get credits() {
        return this.__credits__;
    }

    get instructor() {
        return this.__instructor__;
    }

    get description() {
        return this.__description__;
    }

    get semester() {
        return this.__semester__;
    }

    //A number that puts semesters in time order (year * 10 + term),
    //or null if the semester is missing or not like "Fall 2025".
    get semesterSortKey() {
        if (this.__semester__ === null) {
            return null;
        }

        const parts = this.__semester__.split(" ");
        if (parts.length !== 2) {
            return null;
        }

        const [term, year] = parts;
        const yearNumber = Number(year);
        // Comparisons with NaN are always false, so non-numeric years fail this check
        const isValidYear = year.length === 4 && yearNumber >= 1000 && yearNumber <= 9999;
        if (!(term in TERM_ORDER) || !isValidYear) {
            return null;
        }
        return yearNumber * 10 + TERM_ORDER[term];
    }

    //Value of a field as text for the filter drop-downs ("" when missing).
    getFilterValue(field) {
        const value = this[field];
        return value === null ? "" : String(value);
    }

    //Value of a field as text for display ("N/A" when missing).
    formatField(field) {
        const value = this[field];
        return value === null ? MISSING_TEXT : String(value);
    }

    //True if the course matches every selected filter.
    //selectedFilters is an array of [field, selectedValue] pairs;
    //a selectedValue of "all" matches any course.
    matchesFilters(selectedFilters) {
        for (let [field, selectedValue] of selectedFilters) {
            if (selectedValue !== "all" && this.getFilterValue(field) !== selectedValue) {
                return false;
            }
        }
        return true;
    }

    //Fills the given element with all of this course's details.
    showDetailsIn(container) {
        container.innerHTML = "";

        const heading = document.createElement("h3");
        heading.textContent = this.__id__;
        container.appendChild(heading);

        for (let [label, field] of DETAIL_FIELDS) {
            const row = document.createElement("p");
            const labelElement = document.createElement("strong");
            labelElement.textContent = `${label}: `;
            row.appendChild(labelElement);
            row.appendChild(document.createTextNode(this.formatField(field)));
            container.appendChild(row);
        }

        const description = document.createElement("p");
        description.textContent = this.__description__ ?? "No description available.";
        container.appendChild(description);
    }
}
