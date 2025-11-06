const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
const validator = require('validator');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Database connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'lengau',
  database: 'student_management',
});

db.connect((err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('✅ Connected to MySQL');
});

// Allowed courses
const allowedCourses = [
  'Computer Science',
  'Business Management',
  'Accounting',
  'Marketing',
  'Economics',
  'Engineering',
];

// Validation
function validateStudentData({ student_card_id, name, surname, email, course }) {
  const errors = [];

  if (!student_card_id || !name || !surname || !email || !course)
    errors.push('All fields are required.');

  if (student_card_id && !/^[A-Z0-9\-]{4,20}$/i.test(student_card_id))
    errors.push('Invalid student card ID (only letters, numbers, hyphen).');

  if (name && !/^[a-zA-Z\s]{2,50}$/.test(name)) errors.push('Invalid name format.');
  if (surname && !/^[a-zA-Z\s]{2,50}$/.test(surname)) errors.push('Invalid surname format.');
  if (email && !validator.isEmail(email)) errors.push('Invalid email format.');
  if (course && !allowedCourses.includes(course))
    errors.push('Invalid course selection.');

  return errors;
}

// Get all students
app.get('/students', (req, res) => {
  db.query('SELECT * FROM students ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ message: 'Error fetching students', error: err });
    res.json(results);
  });
});

// Add new student
app.post('/students', (req, res) => {
  const { student_card_id, name, surname, email, course } = req.body;
  const errors = validateStudentData({ student_card_id, name, surname, email, course });

  if (errors.length > 0) return res.status(400).json({ message: errors.join(' ') });

  // Check for duplicate card or email
  db.query(
    'SELECT * FROM students WHERE student_card_id = ? OR email = ?',
    [student_card_id, email],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Error checking existing data', error: err });
      if (results.length > 0)
        return res.status(400).json({ message: 'Student with this card ID or email already exists.' });

      db.query(
        'INSERT INTO students (student_card_id, name, surname, email, course) VALUES (?, ?, ?, ?, ?)',
        [student_card_id.trim(), name.trim(), surname.trim(), email.trim(), course],
        (err, result) => {
          if (err) return res.status(500).json({ message: 'Error adding student', error: err });
          res.status(201).json({ id: result.insertId, student_card_id, name, surname, email, course });
        }
      );
    }
  );
});

// Update student
app.put('/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const { student_card_id, name, surname, email, course } = req.body;

  if (isNaN(id)) return res.status(400).json({ message: 'Invalid ID format' });
  const errors = validateStudentData({ student_card_id, name, surname, email, course });
  if (errors.length > 0) return res.status(400).json({ message: errors.join(' ') });

  db.query(
    'SELECT * FROM students WHERE (student_card_id = ? OR email = ?) AND id != ?',
    [student_card_id, email, id],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Error checking duplicates', error: err });
      if (results.length > 0)
        return res.status(400).json({ message: 'Another student has this card ID or email.' });

      db.query(
        'UPDATE students SET student_card_id = ?, name = ?, surname = ?, email = ?, course = ? WHERE id = ?',
        [student_card_id.trim(), name.trim(), surname.trim(), email.trim(), course, id],
        (err, result) => {
          if (err) return res.status(500).json({ message: 'Error updating student', error: err });
          if (result.affectedRows === 0)
            return res.status(404).json({ message: 'Student not found' });
          res.json({ id, student_card_id, name, surname, email, course });
        }
      );
    }
  );
});

// Delete student
app.delete('/students/:id', (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return res.status(400).json({ message: 'Invalid ID format' });

  db.query('DELETE FROM students WHERE id = ?', [id], (err, result) => {
    if (err) return res.status(500).json({ message: 'Error deleting student', error: err });
    if (result.affectedRows === 0)
      return res.status(404).json({ message: 'Student not found' });
    res.json({ message: 'Student deleted successfully' });
  });
});

// Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(` Server running on port ${5000}`));
