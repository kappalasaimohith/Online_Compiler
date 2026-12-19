const sampleCode = {
    c: `#include <stdio.h>

int main(void) {
    printf("Hello C\\n");
    return 0;
}`,
    java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello Java");
    }
}`,
    python: `print("Hello Python")`,
    javascript: `console.log("Hello JavaScript")`,
    go: `package main
  import ("fmt")
  
  func main() {
    fmt.Println("Hello Go!")
  }`,
    php: `<?php
echo "Hello PHP";
?>`,
    rust: `fn main() { 
  println!("Hello Rust");
  }`,
    cpp: `#include <iostream>
  using namespace std;
  int main() {
      cout << "Hello CPP" << endl;
  return 0;
  }`,
    swift: `import Foundation
 print("Hello Swift")`,
  };
  
  export default sampleCode;
  