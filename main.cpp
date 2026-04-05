#include <iostream>
#include <sstream>
#include <string>

#include "src/api.h"

int main() {
	blockblast::GameApi api;

	std::cout << "BlockBlast 8x8 CLI\n";
	std::cout << "輸入格式: 方塊編號(1-3) x y, 例如: 2 3 4\n";
	std::cout << "方塊旋轉由系統每回合隨機決定。\n";
	std::cout << "輸入 q 可結束遊戲。\n";

	while (true) {
		api.game().printBoard(std::cout);
		api.game().printChoices(std::cout);
		std::cout << "分數: " << api.game().score() << "\n";

		if (api.game().isGameOver()) {
			std::cout << "\n沒有可放置的方塊，遊戲結束。\n";
			break;
		}

		std::cout << "\n請輸入指令: ";
		std::string line;
		if (!std::getline(std::cin, line)) {
			break;
		}
		if (line == "q" || line == "Q") {
			std::cout << "玩家中止遊戲。\n";
			break;
		}

		std::istringstream iss(line);
		int choice = 0;
		int x = 0;
		int y = 0;
		if (!(iss >> choice >> x >> y)) {
			std::cout << "格式錯誤，請重新輸入。\n";
			continue;
		}

		bool ok = api.place(choice, x, y);
		if (!ok) {
			std::cout << "無法放置該方塊（可能越界、重疊或選到空格）。\n";
		}
	}

	std::cout << "最終分數: " << api.game().score() << "\n";
	return 0;
}
