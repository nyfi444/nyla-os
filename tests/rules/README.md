# Firestore rules tests

`firestore.rules` at the repo root is the source of truth for project
nyla-os. These tests run it on a local emulator (port 8287), never against
the live project.

    cd tests/rules && npm install && npm test

Needs Java 11+ (`$JAVA_HOME`, `java` on the PATH, or a JDK under
`~/.local/share`). `RULES_FILE=<path> npm test` runs another rules file.
Publishing rules is Nyla's call each time.
