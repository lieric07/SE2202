// Each filter: [course field, id of its drop-down, whether the field is numeric]
const FILTERS = [
    ["department", "department-filter", false],
    ["level", "level-filter", true],
    ["credits", "credits-filter", true],
    ["instructor", "instructor-filter", false]
];
const MISSING_OPTION_TEXT = "Not specified";

const fileInput = document.getElementById("file-input");
const statusMessage = document.getElementById("status-message");
const sortSelect = document.getElementById("sort-select");
const courseList = document.getElementById("course-list");
const courseDetails = document.getElementById("course-details");
const resultCount = document.getElementById("result-count");

let allCourses = [];
let selectedCourse = null;

//Status messages

function showStatus(message, statusClass) {
    statusMessage.textContent = message;
    statusMessage.className = statusClass;
}

//Loading the file

function handleFileChange() {
    const file = fileInput.files[0];
    if (file === undefined) {
        return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", function () {
        loadCoursesFromText(reader.result);
    });
    reader.addEventListener("error", function () {
        clearCourses();
        showStatus("Could not read the selected file.", "error");
    });
    reader.readAsText(file);
}

function loadCoursesFromText(text) {
    let rawCourses;
    try {
        rawCourses = parseCourseArray(text);
    } catch (error) {
        clearCourses();
        showStatus(error.message, "error");
        return;
    }

    const [courses, skippedCount, duplicateCount] = buildCourses(rawCourses);
    if (courses.length === 0) {
        clearCourses();
        showStatus("No valid courses were found in the file.", "error");
        return;
    }

    allCourses = courses;
    sortSelect.value = "none";
    populateFilterOptions();
    showNoCourseSelected();
    updateCourseList();
    showStatus(buildLoadSummary(courses.length, skippedCount, duplicateCount), "success");
}

//Parses the file text and checks that it holds an array. Throws on any problem.
function parseCourseArray(text) {
    if (text.trim() === "") {
        throw new Error("The selected file is empty.");
    }

    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        throw new Error("Invalid JSON file format.");
    }

    if (typeof data !== "object" || data === null || Object.getPrototypeOf(data) !== Array.prototype) {
        throw new Error("Invalid file: expected a list (array) of course objects.");
    }
    return data;
}

//Turns raw objects into Course objects. Entries that cannot be made into a
//course are skipped, and only the first course with each id is kept.
//Returns [courses, skippedCount, duplicateCount].
function buildCourses(rawCourses) {
    const courses = [];
    const seenIds = new Set();
    let skippedCount = 0;
    let duplicateCount = 0;

    for (let rawCourse of rawCourses) {
        let course;
        try {
            course = new Course(rawCourse);
        } catch (error) {
            skippedCount++;
            continue;
        }

        if (seenIds.has(course.id)) {
            duplicateCount++;
        } else {
            seenIds.add(course.id);
            courses.push(course);
        }
    }
    return [courses, skippedCount, duplicateCount];
}

function buildLoadSummary(loadedCount, skippedCount, duplicateCount) {
    let summary = `Loaded ${loadedCount} course(s).`;
    if (skippedCount > 0) {
        summary += ` Skipped ${skippedCount} invalid entry(ies).`;
    }
    if (duplicateCount > 0) {
        summary += ` Ignored ${duplicateCount} duplicate id(s).`;
    }
    return summary;
}

function clearCourses() {
    allCourses = [];
    populateFilterOptions();
    showNoCourseSelected();
    updateCourseList();
}

//Filter drop-downs

//Unique values of a field, sorted, with "" (missing) last if any course lacks it.
function getUniqueValues(field, isNumeric) {
    const uniqueValues = [...new Set(allCourses.map(course => course.getFilterValue(field)))];
    const presentValues = uniqueValues.filter(value => value !== "");

    if (isNumeric) {
        presentValues.sort((a, b) => Number(a) - Number(b));
    } else {
        presentValues.sort(compareText);
    }

    if (presentValues.length < uniqueValues.length) {
        presentValues.push("");
    }
    return presentValues;
}

function createOption(value, text) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    return option;
}

function populateFilterOptions() {
    for (let [field, selectId, isNumeric] of FILTERS) {
        const select = document.getElementById(selectId);
        select.innerHTML = "";
        select.appendChild(createOption("all", "All"));

        for (let value of getUniqueValues(field, isNumeric)) {
            select.appendChild(createOption(value, value === "" ? MISSING_OPTION_TEXT : value));
        }
    }
}

//Returns [field, selectedValue] pairs for every filter drop-down.
function getSelectedFilters() {
    return FILTERS.map(([field, selectId]) => [field, document.getElementById(selectId).value]);
}

//Sorting

//Case-insensitive text comparison for use with sort.
function compareText(a, b) {
    const lowerA = a.toLowerCase();
    const lowerB = b.toLowerCase();
    if (lowerA < lowerB) {
        return -1;
    }
    if (lowerA > lowerB) {
        return 1;
    }
    return 0;
}

function compareNumbers(a, b) {
    return a - b;
}

//Compares two values that may be null. Null values always go last,
//whichever direction (1 = ascending, -1 = descending) is chosen.
function compareMissingLast(a, b, compareValues, direction) {
    if (a === null && b === null) {
        return 0;
    }
    if (a === null) {
        return 1;
    }
    if (b === null) {
        return -1;
    }
    return direction * compareValues(a, b);
}

function sortCourses(courses, sortOption) {
    if (sortOption === "none") {
        return courses;
    }

    const [field, order] = sortOption.split("-");
    const direction = order === "descending" ? -1 : 1;

    if (field === "semester") {
        return courses.sort((a, b) =>
            compareMissingLast(a.semesterSortKey, b.semesterSortKey, compareNumbers, direction));
    }
    return courses.sort((a, b) => compareMissingLast(a[field], b[field], compareText, direction));
}

//Course list and details

function updateCourseList() {
    courseList.innerHTML = "";

    if (allCourses.length === 0) {
        courseList.appendChild(createPlaceholderItem("Upload a JSON file to see courses."));
        resultCount.textContent = "";
        return;
    }

    const selectedFilters = getSelectedFilters();
    const filteredCourses = allCourses.filter(course => course.matchesFilters(selectedFilters));
    const visibleCourses = sortCourses(filteredCourses, sortSelect.value);

    if (visibleCourses.length === 0) {
        courseList.appendChild(createPlaceholderItem("No courses match the selected filters."));
    }
    for (let course of visibleCourses) {
        courseList.appendChild(createCourseListItem(course));
    }
    resultCount.textContent = `Showing ${visibleCourses.length} of ${allCourses.length} courses`;
}

function createPlaceholderItem(message) {
    const item = document.createElement("li");
    item.className = "placeholder";
    item.textContent = message;
    return item;
}

function createCourseListItem(course) {
    const item = document.createElement("li");
    item.className = course === selectedCourse ? "course-item selected" : "course-item";
    item.textContent = course.id;

    if (course.title !== null) {
        const titleSpan = document.createElement("span");
        titleSpan.className = "course-title";
        titleSpan.textContent = course.title;
        item.appendChild(titleSpan);
    }

    item.addEventListener("click", function () {
        selectCourse(course);
    });
    return item;
}

function selectCourse(course) {
    selectedCourse = course;
    updateCourseList();
    course.showDetailsIn(courseDetails);
}

function showNoCourseSelected() {
    selectedCourse = null;
    courseDetails.innerHTML = "";
    const placeholder = document.createElement("p");
    placeholder.className = "placeholder";
    placeholder.textContent = "Select a course to see its details.";
    courseDetails.appendChild(placeholder);
}

//Event listeners

fileInput.addEventListener("change", handleFileChange);
sortSelect.addEventListener("change", updateCourseList);
for (let filter of FILTERS) {
    document.getElementById(filter[1]).addEventListener("change", updateCourseList);
}
