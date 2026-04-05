#include "api.h"

#include <iostream>
#include <sstream>
#include <string>

int main() {
    blockblast::GameApi api;
    std::string line;

    while (std::getline(std::cin, line)) {
        if (line == "STATE") {
            std::cout << api.stateJson() << "\n";
            continue;
        }

        if (line == "NEW_TURN") {
            api.newTurn();
            std::cout << api.stateJson() << "\n";
            continue;
        }

        if (line == "QUIT") {
            std::cout << "{\"ok\":true}\n";
            break;
        }

        if (line.rfind("PLACE ", 0) == 0) {
            std::istringstream iss(line.substr(6));
            int choice = 0;
            int x = 0;
            int y = 0;
            if (!(iss >> choice >> x >> y)) {
                std::cout << "{\"error\":\"invalid PLACE args\"}\n";
                continue;
            }

            std::string error;
            if (!api.place(choice, x, y, &error)) {
                std::cout << "{\"error\":\"" << error << "\"}\n";
                continue;
            }

            std::cout << api.stateJson() << "\n";
            continue;
        }

        std::cout << "{\"error\":\"unknown command\"}\n";
    }

    return 0;
}
